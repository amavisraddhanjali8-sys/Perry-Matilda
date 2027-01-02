import { initializeApp, getApps } from "firebase/app";
import { getAuth, GoogleAuthProvider } from "firebase/auth";
import {
  doc,
  getDocFromServer,
  getFirestore,
  initializeFirestore,
  type Firestore,
} from "firebase/firestore";
import firebaseConfig from "../../../firebase-applet-config.json" with { type: "json" };
import {
  buildBrowserFirestoreSettings,
  runFirestoreConnectionProbe,
} from "../utils/firebaseConnectionHelpers";

export const app = getApps().length ? getApps()[0] : initializeApp(firebaseConfig);

function createFirestoreDb(): Firestore {
  try {
    return initializeFirestore(
      app,
      buildBrowserFirestoreSettings(),
      firebaseConfig.firestoreDatabaseId
    );
  } catch {
    return getFirestore(app, firebaseConfig.firestoreDatabaseId);
  }
}

export const auth = getAuth(app);
export const db = createFirestoreDb();
export const googleAuthProvider = new GoogleAuthProvider();
googleAuthProvider.setCustomParameters({ prompt: "select_account" });

async function testConnection() {
  await runFirestoreConnectionProbe({
    probe: () => getDocFromServer(doc(db, "test", "connection")),
    onConfigError: () => {
      console.error("Please check your Firebase configuration.");
    },
  });
}

if (typeof window !== "undefined") {
  const scheduleProbe = () => {
    window.setTimeout(() => {
      void testConnection();
    }, 600);
  };

  if (document.readyState === "complete") {
    scheduleProbe();
  } else {
    window.addEventListener("load", scheduleProbe, { once: true });
  }
}
