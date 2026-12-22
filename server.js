import 'dotenv/config';
import express from 'express';
import cors from 'cors';

import stateHandler from './api/state.js';
import resetHandler from './api/reset.js';
import previewHandler from './api/disruptions/preview.js';
import applyHandler from './api/disruptions/apply.js';
import notificationsHandler from './api/notifications.js';

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors());
app.use(express.json());

app.all('/api/state', stateHandler);
app.all('/api/reset', resetHandler);
app.all('/api/disruptions/preview', previewHandler);
app.all('/api/disruptions/apply', applyHandler);
app.all('/api/notifications', notificationsHandler);

app.listen(PORT, () => {
  console.log(`ClassRescue API server running at http://localhost:${PORT}`);
});

