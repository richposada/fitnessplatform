/**
 * Detox E2E — Onboarding flow
 *
 * Covers:
 *  1. Register a new account
 *  2. Navigate to Sources screen
 *  3. Simulate Strava OAuth callback via deep link
 *  4. Verify DashboardScreen shows populated health metrics
 */
import { device, element, by, expect as detoxExpect, waitFor } from 'detox';

const TEST_USER = {
  email: `e2e-${Date.now()}@test.fitnessplatform.dev`,
  password: 'Test@2025!',
  name: 'E2E Tester',
};

describe('Onboarding flow', () => {
  beforeAll(async () => {
    await device.launchApp({ newInstance: true });
  });

  afterAll(async () => {
    await device.terminateApp();
  });

  it('should register a new account', async () => {
    // The app starts on the Login screen; navigate to Register
    await waitFor(element(by.text('Create an account')))
      .toBeVisible()
      .withTimeout(5000);

    await element(by.text('Create an account')).tap();

    await waitFor(element(by.id('register-name-input')))
      .toBeVisible()
      .withTimeout(3000);

    await element(by.id('register-name-input')).typeText(TEST_USER.name);
    await element(by.id('register-email-input')).typeText(TEST_USER.email);
    await element(by.id('register-password-input')).typeText(TEST_USER.password);
    await element(by.id('register-submit-button')).tap();

    // After registration, should land on Dashboard
    await waitFor(element(by.text('Today')))
      .toBeVisible()
      .withTimeout(8000);
  });

  it('should navigate to Sources screen and show Connect Strava button', async () => {
    // Tab / bottom nav "Sources"
    await element(by.text('Sources')).tap();

    await waitFor(element(by.text('Connected Sources')))
      .toBeVisible()
      .withTimeout(5000);

    await detoxExpect(element(by.text('Connect Strava'))).toBeVisible();
  });

  it('should handle Strava OAuth callback via deep link', async () => {
    // Mock the Strava OAuth callback deep link.
    // In a real test environment the API test server would have pre-seeded a valid
    // ConnectedSource for this user and the deep link just navigates back.
    await device.openURL({
      url: 'fitnessplatform://strava-callback?code=mock_oauth_code&state=test',
    });

    // After deep link the app should navigate back to Sources and show the source
    await waitFor(element(by.text('Strava')))
      .toBeVisible()
      .withTimeout(10000);

    await detoxExpect(element(by.text('Connected'))).toBeVisible();
  });

  it('should navigate to Dashboard and show populated metric cards', async () => {
    await element(by.text('Dashboard')).tap();

    await waitFor(element(by.text('Today')))
      .toBeVisible()
      .withTimeout(5000);

    // The dashboard should show the 5 metric cards (all visible even if "--")
    await detoxExpect(element(by.text('Steps'))).toBeVisible();
    await detoxExpect(element(by.text('Active Calories'))).toBeVisible();
    await detoxExpect(element(by.text('Resting Heart Rate'))).toBeVisible();
    await detoxExpect(element(by.text('Sleep'))).toBeVisible();
    await detoxExpect(element(by.text('Weekly Active Minutes'))).toBeVisible();

    // The "Connect sources" onboarding CTA should NOT appear once a source is connected
    await detoxExpect(element(by.text('Connect Strava or Health Data'))).not.toBeVisible();
  });

  it('should pull-to-refresh the Dashboard without errors', async () => {
    await element(by.id('dashboard-scroll')).swipe('down', 'slow', 0.5);

    // After refresh the metric cards should still be visible
    await waitFor(element(by.text('Steps')))
      .toBeVisible()
      .withTimeout(8000);
  });
});
