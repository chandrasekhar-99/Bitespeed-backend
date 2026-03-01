import express from "express";
import identity from "./routes/identity";

const app = express();

app.use(express.json());
app.use(identity);

app.get("/", (req, res) => {
  res.send("Bitespeed Identity Service Running");
});

app.listen(3000, () => {
  console.log("Server running on port 3000");
});