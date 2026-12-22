import { openDatabase } from './db.mjs';
import { createApp, buildFeedService } from './app.mjs';
const db = openDatabase();
const feeds = buildFeedService(db);
const server = createApp(db, { feeds });
const port = Number(process.env.PORT || 3000);
const host = process.env.HOST || '127.0.0.1';
server.listen(port, host, () => {
  console.log('OpportunityHub is running at http://' + host + ':' + port);
  feeds.runDue().catch(console.error);
});
const scheduler = setInterval(() => feeds.runDue().catch(console.error), 15 * 60000);
scheduler.unref();
for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => {
    clearInterval(scheduler);
    server.close(() => { db.close(); process.exit(0); });
  });
}
