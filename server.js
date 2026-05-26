require("dotenv").config();

const express = require("express");
const fs = require("fs");
const path = require("path");

const app = express();
const PORT = process.env.PORT || 3000;
const LOG_FILE = process.env.LOG_FILE || "orders.log";

app.use(express.json());

if (!process.env.PORT || !process.env.APP_NAME) {
  console.error(
    "Attention: Des variables d'environnement cruciales manquent !",
  );
}

app.use((req, res, next) => {
  res.on("finish", () => {
    const timestamp = new Date().toISOString();
    const logLine = `[${timestamp}] ${req.method} ${req.originalUrl} ${res.statusCode}\n`;

    fs.appendFile(path.join(__dirname, LOG_FILE), logLine, (err) => {
      if (err) console.error("Erreur d'écriture dans le fichier de log:", err);
    });
  });
  next();
});

app.get("/", (req, res) => {
  res.json({
    app: process.env.APP_NAME,
    version: "1.0.0",
    environment: process.env.NODE_ENV,
    status: "running",
    uptime: process.uptime(),
  });
});

app.get("/orders", (req, res) => {
  fs.readFile(path.join(__dirname, "orders.json"), "utf8", (err, data) => {
    if (err) {
      return res
        .status(500)
        .json({ error: "Impossible de lire les commandes." });
    }

    let jsonData = JSON.parse(data);
    const statusFilter = req.query.status;

    if (statusFilter) {
      const filteredOrders = jsonData.orders.filter(
        (order) => order.status === statusFilter,
      );
      return res.json(filteredOrders);
    }

    res.json(jsonData.orders);
  });
});

app.post("/orders", (req, res) => {
  const { customer, item, quantity } = req.body;

  if (!customer || !item || !quantity) {
    return res.status(400).json({
      error:
        "Champs obligatoires manquants : customer, item, et quantity sont requis.",
    });
  }

  const filePath = path.join(__dirname, "orders.json");

  fs.readFile(filePath, "utf8", (err, data) => {
    if (err)
      return res
        .status(500)
        .json({ error: "Erreur de lecture de la base de données." });

    let jsonData = JSON.parse(data);

    const newOrder = {
      id:
        jsonData.orders.length > 0
          ? jsonData.orders[jsonData.orders.length - 1].id + 1
          : 1,
      customer,
      item,
      quantity,
      status: "pending",
      date: new Date().toISOString().split("T")[0],
    };

    jsonData.orders.push(newOrder);

    fs.writeFile(filePath, JSON.stringify(jsonData, null, 2), (err) => {
      if (err)
        return res
          .status(500)
          .json({ error: "Erreur lors de la sauvegarde de la commande." });
      res.status(201).json(newOrder);
    });
  });
});

app.get("/config", (req, res) => {
  res.json({
    port: process.env.PORT,
    environment: process.env.NODE_ENV,
  });
});

app.get("/logs", (req, res) => {
  fs.readFile(path.join(__dirname, LOG_FILE), "utf8", (err, data) => {
    if (err) {
      if (err.code === "ENOENT") return res.json([]);
      return res.status(500).json({ error: "Erreur de lecture des logs." });
    }

    const lines = data.split("\n").filter((line) => line.trim() !== "");
    res.json(lines);
  });
});

app.delete("/logs", (req, res) => {
  fs.writeFile(path.join(__dirname, LOG_FILE), "", (err) => {
    if (err)
      return res.status(500).json({ error: "Impossible d'effacer les logs." });
    res.json({ message: "Fichier de logs réinitialisé avec succès." });
  });
});

app.listen(PORT, () => {
  console.log(` Serveur actif sur http://localhost:${PORT}`);
});
