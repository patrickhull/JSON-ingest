import express from "express";
import cors from "cors";
import uploadRouter from "./routes/upload";
import dataRouter from "./routes/data";
import pipelinesRouter from "./routes/pipelines";
import postgresRouter from "./routes/postgres";

const app = express();
const PORT = process.env.PORT ?? 3001;

app.use(cors());
app.use(express.json());

app.use("/api/upload", uploadRouter);
app.use("/api/data", dataRouter);
app.use("/api/pipelines", pipelinesRouter);
app.use("/api/postgres", postgresRouter);

app.get("/api/health", (_req, res) => {
  res.json({ status: "ok" });
});

app.listen(PORT, () => {
  console.log(`Backend running on http://localhost:${PORT}`);
});
