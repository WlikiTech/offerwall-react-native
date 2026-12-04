/** How the React Native CLI (and Expo prebuild) autolinks this module. */
module.exports = {
  dependency: {
    platforms: {
      android: {
        packageImportPath: 'import com.rewardrail.reactnative.RNRewardrailOfferwallPackage;',
        packageInstance: 'new RNRewardrailOfferwallPackage()',
      },
      ios: {},
    },
  },
};
