import NetInfo from '@react-native-community/netinfo';
import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { AppState } from 'react-native';

import { setSessionLostHandler } from '@/services/api';
import { dismissConversationNotifications, setVisibleConversation } from '@/services/notifications';
import { connectSocket, disconnectSocket, getSocket } from '@/services/socket';
import { soundForIncoming } from '@/services/sounds';
import { saveUser } from '@/services/tokenStorage';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { contactPresence, contactsUpdated, resetContacts } from '@/store/slices/contactsSlice';
import { resetCalls } from '@/store/slices/callsSlice';
import {
  conversationMessageChanged,
  conversationRead,
  conversationRemoved,
  conversationUpdated,
  fetchConversations,
  peerPresence,
  resetConversations,
  typingChanged,
} from '@/store/slices/conversationsSlice';
import {
  fetchMessages,
  messageDeleted,
  messageReceived,
  messageOpened,
  messageStatusChanged,
  resetMessages,
  flushOutbox,
} from '@/store/slices/messagesSlice';
import { dropSession, setUser } from '@/store/slices/userSlice';

export type ConnectionStatus = 'connected' | 'connecting' | 'offline';

interface SocketContextValue {
  status: ConnectionStatus;
}

const SocketContext = createContext<SocketContextValue>({ status: 'connecting' });

let activeConversation: string | null = null;

/** The chat screen registers the conversation on screen so new messages are marked read at once. */
export function setActiveConversation(messagesArrayID: string | null): void {
  activeConversation = messagesArrayID;
  setVisibleConversation(messagesArrayID);
  if (messagesArrayID) void dismissConversationNotifications(messagesArrayID);
}

export function SocketProvider({ children }: { children: React.ReactNode }) {
  const dispatch = useAppDispatch();
  const userId = useAppSelector((state) => state.user.user?._id ?? null);
  const [connected, setConnected] = useState(false);
  const [online, setOnline] = useState(true);

  useEffect(() => {
    setSessionLostHandler(() => {
      void dispatch(dropSession());
    });
  }, [dispatch]);

  useEffect(() => NetInfo.addEventListener((state) => setOnline(state.isConnected !== false)), []);

  useEffect(() => {
    if (!userId) {
      disconnectSocket();
      setConnected(false);
      dispatch(resetConversations());
      dispatch(resetMessages());
      dispatch(resetContacts());
      dispatch(resetCalls());
      return undefined;
    }

    const socket = getSocket();

    const onConnect = () => {
      setConnected(true);
      // The server sends pushes only to devices where the app is not on screen.
      socket.emit('app:state', { active: AppState.currentState === 'active' });
      // Anything missed while offline is picked up again here, and messages written offline go out.
      void dispatch(fetchConversations());
      void dispatch(flushOutbox());
      if (activeConversation) {
        socket.emit('joinGroup', { groupId: activeConversation });
        void dispatch(fetchMessages({ messagesArrayID: activeConversation }));
        socket.emit('markRead', { groupId: activeConversation });
      }
    };
    const onDisconnect = () => setConnected(false);

    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);

    socket.on('newMessage', (message) => {
      if (AppState.currentState === 'active') soundForIncoming(message, userId);
      dispatch(messageReceived(message));
      dispatch(conversationMessageChanged(message));
      if (message.senderId !== userId && message.status !== 'read') {
        if (activeConversation === message.messagesArrayID && AppState.currentState === 'active') {
          socket.emit('markRead', { groupId: message.messagesArrayID });
          dispatch(conversationRead(message.messagesArrayID));
        } else if (message.status === 'sent') {
          socket.emit('markDelivered', { messageIds: [message.messageId] });
        }
      }
    });
    socket.on('messageDeleted', (payload) => {
      dispatch(messageDeleted(payload));
    });
    socket.on('messageOpened', (payload) => {
      dispatch(messageOpened(payload));
    });
    socket.on('messageStatus', (payload) => {
      dispatch(messageStatusChanged(payload));
    });
    socket.on('conversationUpdated', (conversation) => {
      dispatch(
        conversationUpdated(
          activeConversation === conversation.messagesArrayID ? { ...conversation, unreadCount: 0 } : conversation,
        ),
      );
    });
    socket.on('conversationRemoved', ({ messagesArrayID }) => {
      dispatch(conversationRemoved(messagesArrayID));
    });
    socket.on('typing', (payload) => {
      if (payload.userId !== userId) dispatch(typingChanged(payload));
    });
    socket.on('presence', (payload) => {
      dispatch(peerPresence(payload));
      dispatch(contactPresence(payload));
    });
    socket.on('contactsUpdated', (contacts) => {
      dispatch(contactsUpdated(contacts));
    });
    socket.on('userUpdated', (user) => {
      if (user._id !== userId) return;
      dispatch(setUser(user));
      void saveUser(user);
    });

    // The socket outlives this provider, so it may already be up when the provider remounts.
    if (socket.connected) onConnect();
    else connectSocket();

    const appState = AppState.addEventListener('change', (next) => {
      if (next === 'active') connectSocket();
      if (socket.connected) socket.emit('app:state', { active: next === 'active' });
    });

    return () => {
      appState.remove();
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.off('newMessage');
      socket.off('messageDeleted');
      socket.off('messageStatus');
      socket.off('messageOpened');
      socket.off('conversationUpdated');
      socket.off('conversationRemoved');
      socket.off('typing');
      socket.off('presence');
      socket.off('contactsUpdated');
      socket.off('userUpdated');
    };
  }, [dispatch, userId]);

  const value = useMemo<SocketContextValue>(
    () => ({ status: !online ? 'offline' : connected ? 'connected' : 'connecting' }),
    [connected, online],
  );

  return <SocketContext.Provider value={value}>{children}</SocketContext.Provider>;
}

export function useConnection(): SocketContextValue {
  return useContext(SocketContext);
}
