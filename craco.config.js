const webpack = require("webpack");

module.exports = {
  webpack: {
    configure: (webpackConfig) => {
      webpackConfig.resolve.fallback = {
        ...webpackConfig.resolve.fallback,
        fs: false,
        path: false,
        crypto: false,
      };

      // Measurable production numbers: REACT_APP_PROFILE=1 swaps in React's
      // profiling build so <Profiler> reports timings in an optimized bundle.
      if (process.env.REACT_APP_PROFILE === "1") {
        webpackConfig.resolve.alias = {
          ...webpackConfig.resolve.alias,
          "react-dom$": "react-dom/profiling",
          "react-dom/client$": "react-dom/profiling",
        };
      }

      webpackConfig.plugins = [
        ...webpackConfig.plugins,
        new webpack.IgnorePlugin({
          resourceRegExp: /^fs$/,
        }),
      ];

      return webpackConfig;
    },
  },
};
