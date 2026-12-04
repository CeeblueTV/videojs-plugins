import { defineConfig } from 'vitest/config';
import { webdriverio } from '@vitest/browser-webdriverio';

const browser = process.env.TEST_BROWSER || 'chrome';

export default defineConfig({
  test: {
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json', 'html', 'lcov'],
      include: ['src/**/*.ts'],
      exclude: [
        'src/**/*.spec.ts',
        'src/**/*.test.ts',
        'src/**/*.d.ts'
      ]
    },
    globals: true,
    environment: 'jsdom',
    projects: [
      {
        extends: true,
        test: {
          name: 'browser',
          browser: {
            enabled: true,
            provider: webdriverio({
              capabilities: {
                'goog:chromeOptions': {
                  args: [
                    '--autoplay-policy=no-user-gesture-required',
                    '--enable-precise-memory-info',
                    '--js-flags=--expose-gc'
                  ]
                },
                'moz:firefoxOptions': {
                  prefs: {
                    'media.autoplay.default': 0,
                    'media.autoplay.enabled.user-gestures-needed': false,
                    'media.autoplay.block-webaudio': false,
                    'media.autoplay.ask-permission': false,
                    'media.autoplay.block-event.enabled': false,
                    'media.block-autoplay-until-in-foreground': false
                  }
                },
                'ms:edgeOptions': {
                  args: ['--autoplay-policy=no-user-gesture-required']
                },
                'safari:autoplay': true
              } as any
            }),
            headless: process.env.TEST_HEADLESS !== 'false',
            instances: [{ name: browser, browser: browser as any }],
            viewport: {
              width: 1920,
              height: 1080
            }
          }
        }
      },
      {
        extends: true,
        test: {
          name: 'ci'
        }
      }
    ]
  }
});
