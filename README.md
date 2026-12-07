# Perfume Live Bid — setup guide (Firebase, free)

## 0. Ki ki ache
- `index.html` — public site: Live / Upcoming / Ended tab, live countdown, bid, bid history (naam + FB profile link), share link
- `admin.html` — tumi (seller) auction banao: photo, start price, increment, start/end time, anti-sniping; bid dekho, CSV download, bidder tracker
- `firestore.rules` — security rules (fake bid ar onno keu auction change thekano)
- `firebase-config.js` — ekhane Firebase config paste korte hobe

Config paste na korle site **DEMO MODE** e cholbe (shudhu tomar browser e). Prothome demo dekhe nao.

## 1. Local e chalano (test)
Folder e terminal khulo:
```
python3 -m http.server 8000
```
Browser e `http://localhost:8000` kholo. (`index.html` double-click korle cholbe na, karon modules lage http.)

## 2. Firebase setup (real, shared bidding)
1. https://console.firebase.google.com → **Add project** (Analytics off rakhte paro).
2. **Build → Firestore Database → Create database** → Production mode → location: `asia-south1` (Mumbai) ba kachher ta.
3. **Build → Authentication → Get started → Sign-in method** → enable **Anonymous** ar **Email/Password**.
4. **Authentication → Users → Add user** → nijer admin email + password dao. Toiri hole oi user er **User UID** copy koro.
5. **Project settings (gear) → Your apps → `</>` Web** → register → je `firebaseConfig` dekhabe, tar `apiKey, authDomain, projectId, appId` `firebase-config.js` e paste koro.
6. **Firestore → Rules** tab → `firestore.rules` er pura content paste koro, `PASTE_ADMIN_UID_HERE` er jaygay step 4 er UID boshao → **Publish**.
7. `admin.html` e gie login koro, auction banao.

## 3. Online kora (GitHub Pages)
Folder ta GitHub repo te push koro → Settings → Pages → branch `main` / root.
Tarpor Firebase Console → Authentication → Settings → **Authorized domains** e `tomarusername.github.io` add koro.
Admin page link `…/admin.html`.

## 4. FB group e kivabe use
Admin panel e auction er **Link** button e click korle oi auction er direct link copy hoy. Group post e paste koro — click korle sorasori oi perfume er bid page khulbe.

## Jene rakho
- Bidder ra nijera naam + FB link dey, tai keu onno er profile dite pare. Tracker e profile link dekhe sondeho hole FB te message kore verify koro.
- Time er hishab bidder er phone er ghori diye dekhay; asol bid accept/reject hoy Firebase er server time e (rules), tai ghori ektu age-pichhe hole o fair thake.
- Photo gulo compress hoye database e-i thake (Storage lage na). Ek auction e max 3ta photo.
- Firebase free plan e din e 50,000 read; onek manush live dekhle bid-er shathe shathe read barbe. Choto/medium group er jonno thik ache.
