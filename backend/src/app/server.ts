import { createApp } from '#app/create-app';
import { readEnvironment } from '#core/config/env';

const { APP_ENV, HOST, PORT } = readEnvironment(process.env);
if (APP_ENV !== 'development') process.env.NODE_ENV = 'production';

createApp().listen(PORT, HOST, (error) => {
  if (error) throw error;
  console.info(`API listening on ${HOST}:${PORT} (${APP_ENV})`);
});
