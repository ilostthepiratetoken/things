(() => {
  const waitForClerk = () => new Promise((resolve, reject) => {
    const started = Date.now();
    const check = () => {
      if (window.Clerk) return resolve(window.Clerk);
      if (Date.now() - started > 15000) return reject(new Error("Clerk did not load. Check the Clerk script and allowed domain."));
      setTimeout(check, 100);
    };
    check();
  });

  async function waitForClerkUI() {
    const started = Date.now();
    while (!window.__internal_ClerkUICtor) {
      if (Date.now() - started > 12000) throw new Error("Clerk sign-in UI did not load. Check Safari content blockers.");
      await new Promise(resolve => setTimeout(resolve, 100));
    }
    return window.__internal_ClerkUICtor;
  }

  async function start() {
    try {
      const Clerk = await waitForClerk();
      const ClerkUI = await waitForClerkUI();
      await Clerk.load({ ui: { ClerkUI } });

      const page = location.pathname.split("/").pop() || "index.html";
      const isHome = page === "index.html";
      const isAccount = page === "account.html";
      const authRoot = document.getElementById("account-auth-root");
      const profile = document.getElementById("account-profile");
      const nameForm = document.getElementById("display-name-form");
      const nameInput = document.getElementById("display-name");
      const nameStatus = document.getElementById("display-name-status");
      let authMounted = false;
      const gamesUrl = new URL("games.html", location.href).href;

      function showUser(user) {
        if (isHome) {
          if (user) location.replace(gamesUrl);
          return;
        }
        if (!isAccount && !user) {
          location.replace(new URL("index.html", location.href).href);
          return;
        }
        if (!authRoot) return;

        if (user) {
          authRoot.hidden = true;
          if (profile) profile.hidden = false;
          const status = document.getElementById("account-status");
          if (status) status.textContent = "Signed in as " + (user.username ? "@" + user.username : "your account");
          if (nameInput && document.activeElement !== nameInput) {
            nameInput.value = (user.unsafeMetadata && user.unsafeMetadata.displayName) || user.username || "";
          }
        } else {
          if (profile) profile.hidden = true;
          authRoot.hidden = false;
          if (!authMounted) {
            authRoot.replaceChildren();
            Clerk.mountSignIn(authRoot, {
              routing: "hash",
              fallbackRedirectUrl: gamesUrl,
              forceRedirectUrl: gamesUrl,
              appearance: {
                elements: {
                  footerAction: { display: "none" },
                  footerActionLink: { display: "none" }
                }
              }
            });
            authMounted = true;
          }
        }
      }

      Clerk.addListener(({ user }) => showUser(user));
      showUser(Clerk.user);

      if (nameForm) {
        nameForm.addEventListener("submit", async event => {
          event.preventDefault();
          if (!Clerk.user || !nameInput) return;
          const displayName = nameInput.value.trim();
          if (!displayName || displayName.length > 32) {
            if (nameStatus) nameStatus.textContent = "Enter a display name between 1 and 32 characters.";
            return;
          }
          const save = nameForm.querySelector("button");
          if (save) { save.disabled = true; save.textContent = "Saving..."; }
          try {
            await Clerk.user.updateMetadata({ unsafeMetadata: { displayName } });
            if (nameStatus) nameStatus.textContent = "Display name saved.";
          } catch (error) {
            if (nameStatus) nameStatus.textContent = error?.errors?.[0]?.longMessage || "Couldn't save your display name. Try again.";
          } finally {
            if (save) { save.disabled = false; save.textContent = "Save display name"; }
          }
        });
      }
    } catch (error) {
      console.error("Account system error:", error);
      const authRoot = document.getElementById("account-auth-root");
      if (authRoot) {
        authRoot.textContent = "Login couldn't load. Refresh the page and check Safari content blockers if it keeps happening.";
        authRoot.style.display = "grid";
        authRoot.style.minHeight = "100px";
        authRoot.style.placeItems = "center";
        authRoot.style.padding = "16px";
        authRoot.style.color = "var(--muted)";
        authRoot.style.fontSize = "13px";
      }
    }
  }

  if (document.readyState === "complete") start();
  else window.addEventListener("load", start, { once: true });
})();