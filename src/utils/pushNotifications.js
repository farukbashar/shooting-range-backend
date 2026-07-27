const pool = require('../db/pool');

// Sends a push notification to every device registered for a given user.
// Uses Expo's push notification service — no extra credentials needed,
// it works directly with Expo push tokens (the ones the mobile app registers).
// Fails silently (logs only) since a failed notification should never break
// the underlying action (e.g. a booking should still succeed even if the
// push send fails).
async function sendPushToUser(userId, { title, body, data = {} }) {
  try {
    const tokensResult = await pool.query(`SELECT token FROM push_tokens WHERE user_id = $1`, [userId]);
    if (tokensResult.rows.length === 0) return;

    const messages = tokensResult.rows.map((row) => ({
      to: row.token,
      sound: 'default',
      title,
      body,
      data,
    }));

    await fetch('https://exp.host/--/api/v2/push/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(messages),
    });
  } catch (err) {
    console.error('Push notification failed:', err.message);
  }
}

module.exports = { sendPushToUser };
