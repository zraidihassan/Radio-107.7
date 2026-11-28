// Configuration Karma minimale : Chromium sans interface, en un seul passage.
module.exports = function (config) {
  config.set({
    basePath: '',
    frameworks: ['jasmine'],
    plugins: [
      require('karma-jasmine'),
      require('karma-chrome-launcher'),
      require('karma-jasmine-html-reporter'),
    ],
    reporters: ['progress', 'kjhtml'],
    browsers: ['ChromeHeadlessCI'],
    customLaunchers: {
      // Le conteneur n'a pas de bac à sable utilisateur : Chromium refuse de
      // démarrer sans ces deux drapeaux.
      ChromeHeadlessCI: {
        base: 'ChromeHeadless',
        flags: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'],
      },
    },
    logLevel: config.LOG_INFO,
    singleRun: true,
    restartOnFileChange: false,
  });
};
