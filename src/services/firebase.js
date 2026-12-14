// src/firebase.js
import { initializeApp } from "firebase/app";
import {
  getDatabase,
  ref,
  set,
  onValue,
  push,
  remove,
  update,
  get,
  query,
  orderByKey,
  startAt,
  endAt,
  runTransaction,
  off,
} from "firebase/database";
import {
  initializeAuth,
  indexedDBLocalPersistence,
  browserLocalPersistence,
  browserSessionPersistence,
  onAuthStateChanged,
} from "firebase/auth";

const firebaseConfig = {
  apiKey: "AIzaSyBJcT3NZYg7_BfW_J9SKuxqiWS0o9SPhTo",
  authDomain: "pavoassembly.firebaseapp.com",
  projectId: "pavoassembly",
  storageBucket: "pavoassembly.appspot.com",
  messagingSenderId: "69575955552",
  appId: "1:69575955552:web:9e324b0b4a4ecdbb085f05",
  databaseURL: "https://pavoassembly-default-rtdb.firebaseio.com/",
};

const app = initializeApp(firebaseConfig);
const db = getDatabase(app);
/**
 * `initializeAuth` thay cho `getAuth`: cùng thứ tự persistence mặc định (giữ phiên cũ),
 * nhưng không kèm popup/redirect resolver — app chỉ đăng nhập email/mật khẩu,
 * nên bỏ được phần lớn mã auth khỏi bundle khởi động.
 */
const auth = initializeAuth(app, {
  persistence: [
    indexedDBLocalPersistence,
    browserLocalPersistence,
    browserSessionPersistence,
  ],
});

/** Chờ Auth khôi phục từ IndexedDB — `get()` trước đó sẽ bị rules `auth != null` từ chối. */
export function waitForFirebaseAuth() {
  if (auth.currentUser) return Promise.resolve(auth.currentUser);
  return new Promise((resolve) => {
    const unsub = onAuthStateChanged(auth, (user) => {
      unsub();
      resolve(user);
    });
  });
}

// Export thêm các hàm thao tác database phổ biến
export {
  db,
  auth,
  ref,
  set,
  onValue,
  push,
  remove,
  update,
  get,
  query,
  orderByKey,
  startAt,
  endAt,
  runTransaction,
  off,
};

/**
 * Firebase Storage chỉ dùng ở Thư viện biểu mẫu → nạp động, không kéo
 * `firebase/storage` vào bundle chính của mọi trang.
 */
let storageModulePromise = null;
export function loadFirebaseStorage() {
  storageModulePromise ??= import("firebase/storage").then((mod) => ({
    ...mod,
    storage: mod.getStorage(app),
  }));
  return storageModulePromise;
}
