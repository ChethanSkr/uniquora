import { openDatabase } from './src/db.mjs';
import { createApp, buildFeedService } from './src/app.mjs';

// The Node preset starts this entry point. Never write a local database on Vercel.
const hosted = process.env.VERCEL === '1';
const db = await openDatabase();
const feeds = db ? buildFeedService(db) : null;
const server = createApp(db, { feeds });
const port = Number(process.env.PORT || 3000);
const host = hosted ? undefined : process.env.HOST || '127.0.0.1';

server.listen(port, host, () => {
  if (!hosted) console.log('OpportunityHub is running at http://' + host + ':' + port);
  if (!db) console.log('Read-only demo. Connect Turso libSQL to enable account features.');
});

if (!hosted) {
  const tick = () => feeds.runDue().catch(error => console.error('Feed job failed', error.code || error.name));
  tick();
  const timer = setInterval(tick, 15 * 60000);
  timer.unref();
  for (const signal of ['SIGINT', 'SIGTERM']) {
    process.on(signal, () => {
      clearInterval(timer);
      server.close(() => { db.close(); process.exit(0); });
    });
  }
}
