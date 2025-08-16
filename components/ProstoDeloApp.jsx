import React, { useEffect, useState } from 'react';
import { Dialog } from '@headlessui/react';
import { initializeApp } from 'firebase/app';
import {
  getAuth,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
} from 'firebase/auth';
import {
  getFirestore,
  collection,
  addDoc,
  query,
  orderBy,
  onSnapshot,
  doc,
  updateDoc,
  deleteDoc,
  serverTimestamp,
} from 'firebase/firestore';
import { getStorage, ref as storageRef, uploadBytesResumable, getDownloadURL } from 'firebase/storage';

// Firebase init (reads NEXT_PUBLIC_... vars)
const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const storage = getStorage(app);

const STAGES = [
  'Новая заявка',
  'Замер',
  'Расчет',
  'Договор',
  'Ждём оплаты',
  'Выполнено',
  'Отказ',
  'Думает',
];

function Badge({ children, className = '' }) {
  return (
    <span className={`text-xs px-2 py-1 rounded-2xl border ${className}`}>{children}</span>
  );
}

export default function ProstoDeloApp() {
  const [user, setUser] = useState(null);
  const [loadingAuth, setLoadingAuth] = useState(true);
  const [clients, setClients] = useState([]);
  const [tasksToday, setTasksToday] = useState([]);
  const [showClientModal, setShowClientModal] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [activeClient, setActiveClient] = useState(null);
  const [queryText, setQueryText] = useState('');
  const [newClient, setNewClient] = useState({ name: '', phone: '', address: '', comment: '' });
  const [uploadFile, setUploadFile] = useState(null);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => {
      setUser(u);
      setLoadingAuth(false);
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    if (!user) return;
    const cRef = collection(db, 'clients');
    const q = query(cRef, orderBy('createdAt', 'desc'));
    const unsub = onSnapshot(q, (snap) => {
      const arr = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      setClients(arr);
    });
    return () => unsub();
  }, [user]);

  useEffect(() => {
    if (!user) return;
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);
    const todayEnd = new Date(todayStart);
    todayEnd.setDate(todayStart.getDate() + 1);

    const tRef = collection(db, 'tasks');
    const q = query(tRef, orderBy('when', 'asc'));
    const unsub = onSnapshot(q, (snap) => {
      const arr = snap.docs
        .map((d) => ({ id: d.id, ...d.data() }))
        .filter((t) => {
          if (!t.when) return false;
          const when = t.when.toDate ? t.when.toDate() : new Date(t.when);
          return when >= todayStart && when < todayEnd;
        });
      setTasksToday(arr);
    });
    return () => unsub();
  }, [user]);

  async function handleLogin(e) {
    e.preventDefault();
    try {
      await signInWithEmailAndPassword(auth, email, password);
    } catch (err) {
      alert('Login failed: ' + err.message);
    }
  }

  function handleLogout() {
    signOut(auth);
  }

  async function handleCreateClient(e) {
    e.preventDefault();
    if (!newClient.name) return alert('Введите имя клиента');
    try {
      const payload = {
        ...newClient,
        owner: user.uid,
        stage: STAGES[0],
        createdAt: serverTimestamp(),
      };
      const docRef = await addDoc(collection(db, 'clients'), payload);

      if (uploadFile) {
        const fRef = storageRef(storage, `clients/${docRef.id}/${uploadFile.name}`);
        const task = uploadBytesResumable(fRef, uploadFile);
        task.on('state_changed', null, (err) => console.error(err), async () => {
          const url = await getDownloadURL(fRef);
          await updateDoc(doc(db, 'clients', docRef.id), { fileUrl: url, fileName: uploadFile.name });
        });
      }

      setNewClient({ name: '', phone: '', address: '', comment: '' });
      setUploadFile(null);
      setShowClientModal(false);
    } catch (err) {
      alert('Ошибка: ' + err.message);
    }
  }

  async function changeStage(clientId, nextStage) {
    const d = doc(db, 'clients', clientId);
    await updateDoc(d, { stage: nextStage });
  }

  async function removeClient(clientId) {
    if (!confirm('Удалить клиента?')) return;
    await deleteDoc(doc(db, 'clients', clientId));
  }

  async function createQuotation(client) {
    await addDoc(collection(db, 'quotes'), {
      clientId: client.id,
      clientName: client.name,
      createdAt: serverTimestamp(),
      owner: user.uid,
      items: [],
    });
    alert('КП создан (черновик)');
  }

  const filtered = clients.filter((c) => {
    const q = queryText.trim().toLowerCase();
    if (!q) return true;
    return (
      (c.name || '').toLowerCase().includes(q) ||
      (c.phone || '').toLowerCase().includes(q) ||
      (c.address || '').toLowerCase().includes(q)
    );
  });

  if (loadingAuth) return <div className="p-6">Загрузка...</div>;

  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50 p-4">
        <div className="max-w-md w-full bg-white shadow-md rounded-lg p-6">
          <h2 className="text-2xl font-semibold mb-4">ПростоДело — Вход</h2>
          <form onSubmit={handleLogin} className="space-y-3">
            <input value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email" className="w-full border px-3 py-2 rounded" />
            <input value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Пароль" type="password" className="w-full border px-3 py-2 rounded" />
            <button className="w-full py-2 rounded bg-blue-600 text-white">Войти</button>
          </form>
          <p className="text-sm text-gray-500 mt-3">Используй аккаунт Firebase (email/password). Если нужно — могу подсказать, как создать пользователя.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-100 p-4 md:p-8">
      <header className="max-w-4xl mx-auto flex items-center justify-between">
        <h1 className="text-2xl font-bold">ГАЛЕРЕЯ ПОТОЛКОВ — ПростоДело</h1>
        <div className="flex items-center gap-3">
          <Badge className="border-gray-300">{user.email}</Badge>
          <button onClick={handleLogout} className="px-3 py-1 border rounded">Выйти</button>
        </div>
      </header>

      <main className="max-w-4xl mx-auto mt-6 grid grid-cols-1 md:grid-cols-3 gap-6">
        <section className="col-span-1 bg-white p-4 rounded shadow">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold">Мои задачи на сегодня</h2>
            <button onClick={() => setShowClientModal(true)} className="text-sm px-2 py-1 border rounded">+ Клиент</button>
          </div>
          <div className="mt-3 space-y-2">
            {tasksToday.length === 0 && <div className="text-sm text-gray-500">Задач нет</div>}
            {tasksToday.map((t) => (
              <div key={t.id} className="p-2 border rounded flex items-start justify-between">
                <div>
                  <div className="font-medium">{t.title || 'Встреча'}</div>
                  <div className="text-xs text-gray-500">{t.when && t.when.toDate ? t.when.toDate().toLocaleString() : String(t.when)}</div>
                </div>
                <div>
                  <Badge>{t.type || 'Встреча'}</Badge>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="col-span-2 bg-white p-4 rounded shadow">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold">Клиенты</h2>
            <div className="flex items-center gap-2">
              <input value={queryText} onChange={(e) => setQueryText(e.target.value)} placeholder="Поиск по базе" className="border px-2 py-1 rounded" />
            </div>
          </div>

          <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-3">
            {filtered.map((c) => (
              <div key={c.id} className="p-3 border rounded flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="font-medium">{c.name}</div>
                    <div className="text-sm text-gray-500">{c.phone}</div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge className={`border-gray-300`}>{c.stage || '—'}</Badge>
                    <button onClick={() => { setActiveClient(c); setShowClientModal(true); }} className="px-2 py-1 border rounded text-sm">Открыть</button>
                  </div>
                </div>
                <div className="text-sm text-gray-600">{c.address}</div>
                <div className="flex items-center gap-2 mt-2">
                  <button onClick={() => createQuotation(c)} className="text-sm px-2 py-1 rounded border">Создать КП</button>
                  <button onClick={() => alert('Создать счёт — тут можно интегрировать генерацию PDF')} className="text-sm px-2 py-1 rounded border">Создать счёт</button>
                </div>
                <div className="flex items-center gap-2 mt-2">
                  <select value={c.stage} onChange={(e) => changeStage(c.id, e.target.value)} className="text-sm border rounded px-2 py-1">
                    {STAGES.map((s) => <option key={s} value={s}>{s}</option>)}
                  </select>
                  <button onClick={() => removeClient(c.id)} className="text-sm px-2 py-1 rounded border text-red-600">Удалить</button>
                </div>
              </div>
            ))}
          </div>
        </section>
      </main>

      <Dialog open={showClientModal} onClose={() => { setShowClientModal(false); setActiveClient(null); }} className="fixed inset-0 z-50">
        <div className="flex items-center justify-center min-h-screen p-4">
          <Dialog.Panel className="w-full max-w-xl bg-white rounded shadow p-6">
            <Dialog.Title className="text-lg font-semibold">{activeClient ? 'Карточка клиента' : 'Новый клиент'}</Dialog.Title>
            {activeClient ? (
              <div className="mt-4 space-y-3">
                <div className="font-medium">{activeClient.name}</div>
                <div className="text-sm">Тел: {activeClient.phone}</div>
                <div className="text-sm">Адрес: {activeClient.address}</div>
                <div className="text-sm text-gray-600">{activeClient.comment}</div>
                {activeClient.fileUrl && (
                  <div>
                    <a href={activeClient.fileUrl} target="_blank" rel="noreferrer" className="underline text-sm">Файл: {activeClient.fileName}</a>
                  </div>
                )}
                <div className="flex gap-2 mt-4">
                  <button onClick={() => createQuotation(activeClient)} className="px-3 py-1 border rounded">Создать КП</button>
                  <button onClick={() => { setShowClientModal(false); setActiveClient(null); }} className="px-3 py-1 border rounded">Закрыть</button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleCreateClient} className="mt-4 space-y-3">
                <input value={newClient.name} onChange={(e) => setNewClient({ ...newClient, name: e.target.value })} placeholder="Имя" className="w-full border px-3 py-2 rounded" />
                <input value={newClient.phone} onChange={(e) => setNewClient({ ...newClient, phone: e.target.value })} placeholder="Телефон" className="w-full border px-3 py-2 rounded" />
                <input value={newClient.address} onChange={(e) => setNewClient({ ...newClient, address: e.target.value })} placeholder="Адрес" className="w-full border px-3 py-2 rounded" />
                <textarea value={newClient.comment} onChange={(e) => setNewClient({ ...newClient, comment: e.target.value })} placeholder="Комментарий" className="w-full border px-3 py-2 rounded" />
                <div>
                  <label className="text-sm">Фото/файл (опционально)</label>
                  <input type="file" onChange={(e) => setUploadFile(e.target.files[0])} className="mt-1" />
                </div>
                <div className="flex gap-2">
                  <button className="px-3 py-1 bg-blue-600 text-white rounded">Сохранить</button>
                  <button type="button" onClick={() => { setShowClientModal(false); setNewClient({ name: '', phone: '', address: '', comment: '' }); }} className="px-3 py-1 border rounded">Отмена</button>
                </div>
              </form>
            )}
          </Dialog.Panel>
        </div>
      </Dialog>

      <footer className="max-w-4xl mx-auto mt-6 text-sm text-gray-500">Минимальная версия MVP — {new Date().toLocaleDateString()}</footer>
    </div>
  );
}
