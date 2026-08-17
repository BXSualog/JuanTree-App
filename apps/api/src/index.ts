import "dotenv/config";
import { createApp } from "./app";

const port = Number(process.env.API_PORT ?? 3001);
const app = createApp();

app.listen(port, () => {
  console.log(`AquillarAi API running on http://localhost:${port}`);
});
