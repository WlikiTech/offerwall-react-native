// Autolink the module from the parent folder, as if it were installed from npm.
const path = require('path');

module.exports = {
  dependencies: {
    '@rewardrail/react-native-offerwall': { root: path.resolve(__dirname, '..') },
  },
};
