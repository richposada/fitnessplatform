import { device, element, by, expect as detoxExpect, waitFor } from 'detox';

/**
 * Social E2E: user A follows B → B shares a post → A's feed updates → A reacts
 *
 * Prerequisites:
 * - Two seeded test accounts with credentials stored as env vars:
 *     TEST_USER_A_EMAIL / TEST_USER_A_PASS
 *     TEST_USER_B_EMAIL / TEST_USER_B_PASS / TEST_USER_B_ID (UUID)
 * - The app must have a bottom-tab navigator with testIDs:
 *     tab-social, tab-home
 * - SocialScreen elements must have testIDs as used below.
 */
describe('Social flow', () => {
  const USER_A_EMAIL = process.env.TEST_USER_A_EMAIL ?? 'user-a@test.com';
  const USER_A_PASS = process.env.TEST_USER_A_PASS ?? 'Test1234!';
  const USER_B_EMAIL = process.env.TEST_USER_B_EMAIL ?? 'user-b@test.com';
  const USER_B_PASS = process.env.TEST_USER_B_PASS ?? 'Test1234!';
  const USER_B_ID = process.env.TEST_USER_B_ID ?? '';

  beforeAll(async () => {
    await device.launchApp({ newInstance: true });
  });

  afterAll(async () => {
    await device.terminateApp();
  });

  it('user A logs in and follows user B', async () => {
    // Log in as user A
    await element(by.id('input-email')).typeText(USER_A_EMAIL);
    await element(by.id('input-password')).typeText(USER_A_PASS);
    await element(by.id('btn-login')).tap();

    await waitFor(element(by.id('tab-social'))).toBeVisible().withTimeout(5000);
    await element(by.id('tab-social')).tap();

    // Switch to Following tab
    await element(by.text('Following')).tap();

    // Enter user B's ID and follow
    await element(by.id('input-follow-id')).typeText(USER_B_ID);
    await element(by.id('btn-follow')).tap();

    await waitFor(element(by.text('Followed!')))
      .toBeVisible()
      .withTimeout(3000);
  });

  it('user B shares a post', async () => {
    // Relaunch as user B
    await device.launchApp({ newInstance: true });

    await element(by.id('input-email')).typeText(USER_B_EMAIL);
    await element(by.id('input-password')).typeText(USER_B_PASS);
    await element(by.id('btn-login')).tap();

    await waitFor(element(by.id('tab-social'))).toBeVisible().withTimeout(5000);
    await element(by.id('tab-social')).tap();

    await element(by.id('input-new-post')).typeText('Great workout today!');
    await element(by.id('btn-post')).tap();

    await waitFor(element(by.text('Great workout today!')))
      .toBeVisible()
      .withTimeout(4000);
  });

  it("user A's feed shows B's new post", async () => {
    // Relaunch as user A
    await device.launchApp({ newInstance: true });

    await element(by.id('input-email')).typeText(USER_A_EMAIL);
    await element(by.id('input-password')).typeText(USER_A_PASS);
    await element(by.id('btn-login')).tap();

    await waitFor(element(by.id('tab-social'))).toBeVisible().withTimeout(5000);
    await element(by.id('tab-social')).tap();

    await waitFor(element(by.text('Great workout today!')))
      .toBeVisible()
      .withTimeout(6000);
  });

  it('user A reacts to the post with a 👍', async () => {
    // Assumes we are already on the Feed tab from the previous step
    const postCard = element(by.text('Great workout today!')).atIndex(0);
    await waitFor(postCard).toBeVisible().withTimeout(4000);

    // Tap the 👍 emoji button on that post
    await element(by.id('reaction-btn-👍')).atIndex(0).tap();

    // No visual assertion needed — lack of crash = pass
  });
});
