# React Native module pod (iOS side). It depends on the Rewardrail iOS SDK pod, which is not on CocoaPods trunk
# (trunk takes no new pods): the app's ios/Podfile must say where it comes from, e.g.
#   pod 'RewardrailOfferwall', :git => 'https://github.com/WlikiTech/offerwall-ios.git', :tag => '0.1.0'
require "json"

package = JSON.parse(File.read(File.join(__dir__, "package.json")))

Pod::Spec.new do |s|
  s.name         = "react-native-rewardrail-offerwall"
  s.version      = package["version"]
  s.summary      = package["description"]
  s.homepage     = package["homepage"]
  s.license      = { :type => "Proprietary", :file => "LICENSE" }
  s.author       = "Rewardrail"
  s.platforms    = { :ios => "14.0" }
  s.source       = { :git => "https://github.com/WlikiTech/offerwall-react-native.git", :tag => s.version.to_s }
  s.source_files = "ios/**/*.{h,m,mm,swift}"
  s.swift_version = "5.7"

  s.dependency "RewardrailOfferwall", "0.1.0"
  s.pod_target_xcconfig = { "DEFINES_MODULE" => "YES" }

  # React Native 0.71+: the right React dependencies for the old and the new architecture
  if respond_to?(:install_modules_dependencies, true)
    install_modules_dependencies(s)
  else
    s.dependency "React-Core"
  end
end
