// Réception des notifications sur le téléphone (ajouté au service worker de l'application à la construction).
// Le relais envoie { web_push: 8030, notification: { title, body, navigate } } : l'iPhone l'affiche seul,
// les autres navigateurs passent par ce fichier. Une notification est TOUJOURS affichée, même si le message est vide :
// sinon le navigateur finit par retirer la permission.

self.addEventListener("push", (evenement) => {
  let d = {};
  try {
    d = evenement.data ? evenement.data.json() : {};
  } catch {
    d = {};
  }
  const n = d && typeof d.notification === "object" && d.notification ? d.notification : d || {};
  const titre = typeof n.title === "string" && n.title ? n.title : "Smart TRAVEL";
  evenement.waitUntil(
    self.registration.showNotification(titre, {
      body: typeof n.body === "string" && n.body ? n.body : "Du nouveau dans votre espace.",
      icon: "/icones/icone-192.png",
      badge: "/icones/icone-192.png",
      tag: "smart-travel",
      data: { url: typeof n.navigate === "string" ? n.navigate : "/accueil" },
    }),
  );
});

// Un appui ouvre l'application sur la bonne page (toujours sur notre propre adresse).
self.addEventListener("notificationclick", (evenement) => {
  evenement.notification.close();
  let chemin = "/accueil";
  try {
    const u = new URL((evenement.notification.data && evenement.notification.data.url) || "/accueil", self.location.origin);
    chemin = u.pathname + u.search;
  } catch {
    chemin = "/accueil";
  }
  const adresse = new URL(chemin, self.location.origin).href;
  evenement.waitUntil(
    (async () => {
      const fenetres = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      for (const f of fenetres) {
        try {
          await f.navigate(adresse);
          return f.focus();
        } catch {
          // Cette fenêtre ne peut pas être dirigée : on essaie la suivante.
        }
      }
      return self.clients.openWindow(adresse);
    })(),
  );
});
