module.exports = {
  dependencies: {
    // Native Android module (MvcpScrollViewManagerModule) references
    // `com.facebook.react.uimanager.UIManagerModuleListener`, which no longer
    // exists in this RN version and fails the Gradle build. The library's
    // `FlatList` export (the only part used here, via
    // react-native-bidirectional-infinite-scroll) is just RN's own FlatList
    // re-exported, so the native module is never actually needed — skip
    // autolinking it.
    '@stream-io/flat-list-mvcp': {
      platforms: {
        android: null,
      },
    },
  },
};
