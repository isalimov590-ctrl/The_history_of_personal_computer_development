import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js';
import { getAuth, signInAnonymously, onAuthStateChanged } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js';
import { getFirestore, collection, addDoc, serverTimestamp, query, orderBy, limit, getDocs } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';

(function(){
  const cfg = window.firebaseConfig || {};
  const missing = !cfg || Object.values(cfg).some(v => !v || String(v).includes('REPLACE_ME'));

  function lsGet(key, def){
    try { return JSON.parse(localStorage.getItem(key)) || def; } catch(e){ return def; }
  }
  function lsSet(key, val){
    try { localStorage.setItem(key, JSON.stringify(val)); } catch(e){}
  }

  if (missing) {
    window.DB = {
      enabled: false,
      reason: 'Firebase не сконфигурирован — используется локальное хранилище',
      async addResult(result){
        const list = lsGet('pcHistoryTestResults', []);
        list.push({ ...result, date: new Date().toLocaleDateString('ru-RU') });
        list.sort((a,b)=> (b.percentage||0) - (a.percentage||0));
        lsSet('pcHistoryTestResults', list);
      },
      async getTopResults(n=10){
        const list = lsGet('pcHistoryTestResults', []);
        return list.slice(0, n);
      },
      async addReview(review){
        const list = lsGet('pcHistoryReviews', []);
        list.unshift({ ...review, createdAt: new Date().toISOString() });
        lsSet('pcHistoryReviews', list);
      },
      async getReviews(n=12){
        const list = lsGet('pcHistoryReviews', []);
        return list.slice(0, n);
      }
    };
    console.warn('[DB] ' + window.DB.reason);
    return;
  }

  const app = initializeApp(cfg);
  const auth = getAuth(app);
  const db = getFirestore(app);

  signInAnonymously(auth).catch(err => console.warn('[Auth] anon sign-in error', err));
  onAuthStateChanged(auth, (user) => {
    if (user) {
      console.log('[Auth] signed in anonymously as', user.uid);
    }
  });

  const reviewsCol = collection(db, 'reviews');
  const resultsCol = collection(db, 'quizResults');

  window.DB = {
    enabled: true,
    async addResult(result){
      try {
        await addDoc(resultsCol, { ...result, createdAt: serverTimestamp() });
      } catch(e){ console.error('[DB] addResult failed', e); }
    },
    async getTopResults(n=10){
      try {
        const q = query(resultsCol, orderBy('percentage', 'desc'), orderBy('createdAt', 'desc'), limit(n));
        const snap = await getDocs(q);
        return snap.docs.map(d => ({ id: d.id, ...d.data() }));
      } catch(e){ console.error('[DB] getTopResults failed', e); return []; }
    },
    async addReview(review){
      try {
        await addDoc(reviewsCol, { ...review, createdAt: serverTimestamp() });
      } catch(e){ console.error('[DB] addReview failed', e); }
    },
    async getReviews(n=12){
      try {
        const q = query(reviewsCol, orderBy('createdAt', 'desc'), limit(n));
        const snap = await getDocs(q);
        return snap.docs.map(d => ({ id: d.id, ...d.data() }));
      } catch(e){ console.error('[DB] getReviews failed', e); return []; }
    }
  };
})();
