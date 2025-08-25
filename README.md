# 🍻 Compteur Boissons – MRC

![Logo MRC](./src/1692453031.png)

Application web pour suivre en temps réel le nombre de **pichets**, **bières** et **sodas** servis.  
Chaque session est identifiée par un **code unique** : les participants peuvent la rejoindre depuis leur appareil et mettre à jour les compteurs en direct.  

Projet réalisé avec **React + Vite** et synchronisation via **Supabase (Postgres + Realtime)**.

---

## ✨ Fonctionnalités

- Création d’une session avec code aléatoire
- Jointure à une session existante avec le code
- Compteurs interactifs (🍻 Pichets, 🥤 Sodas, 🍺 Bières)
- Historique des actions (+1, -1, reset, undo)
- Export CSV de l’historique
- Persistance locale (fallback) ou Supabase (multi-appareils en temps réel)
- Réinitialisation atomique via Supabase RPC

---

## 🚀 Démarrer en local

1. **Cloner le repo :**
   ```bash
   git clone https://github.com/<ton-user>/<ton-repo>.git
   cd <ton-repo>
