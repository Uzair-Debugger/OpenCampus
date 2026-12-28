const {
  AccessToken,
  RoomServiceClient,
  TrackSource,
} = require("livekit-server-sdk");
const { reject } = require("./access");
function config() {
  const {
    LIVEKIT_URL: url,
    LIVEKIT_API_KEY: key,
    LIVEKIT_API_SECRET: secret,
  } = process.env;
  if (!url || !key || !secret) reject("Live media is not configured.", 503);
  return { url, key, secret };
}
function service() {
  const { key, secret, url } = config();
  return new RoomServiceClient(
    process.env.LIVEKIT_HTTP_URL || url.replace(/^ws/, "http"),
    key,
    secret,
  );
}
function permission(screen) {
  const sources = [TrackSource.CAMERA, TrackSource.MICROPHONE];
  if (screen) sources.push(TrackSource.SCREEN_SHARE);
  return {
    canPublish: true,
    canSubscribe: true,
    canPublishData: false,
    canPublishSources: sources,
  };
}
async function ticket(id, user, host) {
  const { key, secret, url } = config();
  const token = new AccessToken(key, secret, {
    identity: String(user._id),
    name: user.userName,
    ttl: "60s",
  });
  token.addGrant({ room: id, roomJoin: true, ...permission(host) });
  return { url, token: await token.toJwt() };
}
module.exports = { service, permission, ticket };
