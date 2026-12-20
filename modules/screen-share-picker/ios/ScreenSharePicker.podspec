Pod::Spec.new do |s|
  s.name           = 'ScreenSharePicker'
  s.version        = '1.0.0'
  s.summary        = 'Opens the iPhone screen-broadcast picker for ChatWazobia calls'
  s.author         = 'ChatWazobia'
  s.homepage       = 'https://chatwazobiaai.com'
  s.license        = 'UNLICENSED'
  s.platforms      = { :ios => '16.4' }
  s.source         = { git: '' }
  s.static_framework = true
  s.dependency 'ExpoModulesCore'
  s.frameworks     = 'ReplayKit'
  s.source_files   = '**/*.swift'
end
