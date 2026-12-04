"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.EVENT_NAME = exports.MODULE_NAME = void 0;
exports.getNativeModule = getNativeModule;
const react_native_1 = require("react-native");
/** The native module's name: RNRewardrailOfferwallModule.kt and RNRewardrailOfferwall.swift / .m. */
exports.MODULE_NAME = 'RNRewardrailOfferwall';
/** The one event name both native modules send; the payload's `type` says which callback it is. */
exports.EVENT_NAME = 'RewardrailOfferwallEvent';
function getNativeModule() {
    const m = react_native_1.NativeModules[exports.MODULE_NAME];
    return m ? m : null;
}
