/* 게시판 데이터 (글 · 댓글 · 추천 저장과 불러오기)
   - 화면(board.js)은 이 파일의 BoardStore 함수만 부릅니다.
   - 사이트 주소로 열면 Firebase(Firestore)에 저장해서 누구나 같은 글을 봅니다. 연결 준비는 auth.js의 Cloud가 합니다.
   - 파일로 열었거나 Firebase에 연결하지 못하면 예전처럼 이 브라우저(localStorage)에 저장합니다.
   - 결과를 기다리는 모양(async)이고, 누가 썼는지는 auth.js의 로그인 정보로 정합니다.
   - 공지 글의 제목·내용은 아무도 바꾸지 못하게 이 파일에만 두고, 서버에는 조회수·댓글 수만 저장합니다. */

const BOARD_KEY = 'wte-board';
const BOARD_VIEWED_KEY = 'wte-board-viewed'; // 이번 방문에서 이미 본 글 (새로고침할 때마다 조회수가 오르지 않게)
const BOARD_SYSTEM_ID = '__system__';        // 운영자 공지 (가입 아이디 규칙에 맞지 않아서 누구도 이 아이디로 가입할 수 없음)

/* 말머리: 공지는 운영자만 씀 */
const BOARD_CATEGORIES = [
  { key: 'notice', label: '공지', icon: '📢', writable: false },
  { key: 'food', label: '맛집 추천', icon: '🍜', writable: true },
  { key: 'pick', label: '메뉴 고민', icon: '🤔', writable: true },
  { key: 'free', label: '자유', icon: '💬', writable: true }
];

const BOARD_LIMITS = { titleMin: 2, titleMax: 50, contentMin: 5, contentMax: 2000, commentMax: 300, pageSize: 10 };

function boardCategory(key) {
  return BOARD_CATEGORIES.find((c) => c.key === key) || BOARD_CATEGORIES[3];
}

/* 처음 열었을 때 넣어 두는 이용 안내 공지 */
function boardSeed() {
  return {
    nextId: 2,
    nextCommentId: 1,
    posts: [{
      id: 1,
      category: 'notice',
      title: '게시판 이용 안내',
      content: '오늘 뭐 먹지? 게시판에 오신 걸 환영해요!\n\n' +
        '🍜 맛집 추천: 학교 앞 단골집, 가성비 좋은 식당을 알려 주세요.\n' +
        '🤔 메뉴 고민: 두 메뉴 사이에서 고민될 때 의견을 물어보세요.\n' +
        '💬 자유: 먹는 이야기라면 뭐든 좋아요.\n\n' +
        '글쓰기, 댓글, 추천은 로그인한 다음 할 수 있어요.\n' +
        '다른 사람을 불편하게 하는 글은 지워 주세요. 함께 즐겁게 이용해요 😋',
      authorId: BOARD_SYSTEM_ID,
      authorName: '운영자',
      createdAt: new Date(2026, 9, 15, 9, 0).getTime(),
      updatedAt: null,
      views: 0,
      likes: [],
      comments: []
    }]
  };
}

/* ---------- 저장소 (서버로 바꿀 때 이 부분이 서버 요청으로 바뀜) ---------- */
function readBoard() {
  try {
    const raw = localStorage.getItem(BOARD_KEY);
    if (raw) return JSON.parse(raw);
  } catch (e) { /* 아래에서 새로 만듦 */ }
  const seed = boardSeed();
  writeBoard(seed);
  return seed;
}

function writeBoard(data) {
  try {
    localStorage.setItem(BOARD_KEY, JSON.stringify(data));
    return true;
  } catch (e) {
    return false;
  }
}

function boardDelay(value) {
  return new Promise((resolve) => setTimeout(() => resolve(value), 120));
}

function boardFail(message, field) {
  return boardDelay({ ok: false, message: message, field: field || '' });
}

/* 화면에 넘길 때 쓰는 모양 (추천한 사람 목록 대신 개수와 내가 추천했는지)
   isGone(아이디): 탈퇴한 회원인지, comments: 글 보기에서 함께 넘길 댓글 */
function publicPost(post, user, isGone, comments) {
  const authorGone = post.authorId !== BOARD_SYSTEM_ID && isGone(post.authorId);
  const result = {
    id: post.id,
    category: post.category,
    title: post.title,
    content: post.content,
    authorName: authorGone ? '탈퇴한 회원' : post.authorName,
    isMine: Boolean(user) && post.authorId === user.id,
    isNotice: post.category === 'notice',
    createdAt: post.createdAt,
    updatedAt: post.updatedAt,
    views: post.views,
    likeCount: post.likes.length,
    liked: Boolean(user) && post.likes.includes(user.id),
    commentCount: comments ? comments.length : (post.comments ? post.comments.length : post.commentCount || 0)
  };
  if (comments) {
    result.comments = comments.map((c) => ({
      id: c.id,
      content: c.content,
      authorName: isGone(c.authorId) ? '탈퇴한 회원' : c.authorName,
      isMine: Boolean(user) && c.authorId === user.id,
      isPostAuthor: c.authorId === post.authorId,
      createdAt: c.createdAt
    }));
  }
  return result;
}

/* 글 목록 만들기: 공지는 따로(항상 맨 위), 나머지는 최신순 + 말머리·검색·페이지 (두 저장 방식이 같이 씀) */
function buildBoardList(posts, { category = 'all', field = 'title', query = '', page = 1 }, user, isGone) {
  const keyword = query.trim().toLowerCase();
  const notices = posts.filter((p) => p.category === 'notice').sort((a, b) => b.id - a.id);
  let normal = posts.filter((p) => p.category !== 'notice');
  if (category !== 'all') normal = normal.filter((p) => p.category === category);
  if (keyword) {
    normal = normal.filter((p) => {
      if (field === 'author') return p.authorName.toLowerCase().includes(keyword);
      if (field === 'content') return p.content.toLowerCase().includes(keyword);
      return p.title.toLowerCase().includes(keyword) || (field === 'all' && p.content.toLowerCase().includes(keyword));
    });
  }
  normal.sort((a, b) => b.id - a.id);

  const total = normal.length;
  const pages = Math.max(1, Math.ceil(total / BOARD_LIMITS.pageSize));
  const current = Math.min(Math.max(1, page), pages);
  const start = (current - 1) * BOARD_LIMITS.pageSize;
  return {
    ok: true,
    notices: category === 'all' && !keyword ? notices.map((p) => publicPost(p, user, isGone)) : [],
    posts: normal.slice(start, start + BOARD_LIMITS.pageSize).map((p) => publicPost(p, user, isGone)),
    total: total,
    page: current,
    pages: pages,
    startNumber: total - start // 목록 번호 (가장 최근 글이 가장 큰 번호)
  };
}

/* 이번 방문에서 처음 보는 글인지 (처음이면 본 것으로 기억) */
function firstViewThisVisit(id) {
  let viewed = [];
  try { viewed = JSON.parse(sessionStorage.getItem(BOARD_VIEWED_KEY)) || []; } catch (e) { /* 처음 */ }
  if (viewed.includes(id)) return false;
  viewed.push(id);
  try { sessionStorage.setItem(BOARD_VIEWED_KEY, JSON.stringify(viewed)); } catch (e) { /* 기억 못 해도 괜찮음 */ }
  return true;
}

function localIsGone(id) {
  return typeof Auth !== 'undefined' && !Auth.userExists(id);
}

function checkPostFields({ category, title, content }) {
  const cat = BOARD_CATEGORIES.find((c) => c.key === category);
  if (!cat || !cat.writable) return { field: 'category', message: '말머리를 골라 주세요.' };
  const t = (title || '').trim();
  if (t.length < BOARD_LIMITS.titleMin) return { field: 'title', message: '제목을 ' + BOARD_LIMITS.titleMin + '자 이상 입력해 주세요.' };
  if (t.length > BOARD_LIMITS.titleMax) return { field: 'title', message: '제목은 ' + BOARD_LIMITS.titleMax + '자까지 쓸 수 있어요.' };
  const c = (content || '').trim();
  if (c.length < BOARD_LIMITS.contentMin) return { field: 'content', message: '내용을 ' + BOARD_LIMITS.contentMin + '자 이상 입력해 주세요.' };
  if (c.length > BOARD_LIMITS.contentMax) return { field: 'content', message: '내용은 ' + BOARD_LIMITS.contentMax.toLocaleString('ko-KR') + '자까지 쓸 수 있어요.' };
  return null;
}

function currentBoardUser() {
  return typeof Auth !== 'undefined' ? Auth.getCurrentUser() : null;
}

/* ---------- 이 브라우저에 저장하는 방식 (파일로 열었거나 서버에 연결하지 못할 때) ---------- */
const LocalBoard = {
  async list(options) {
    return boardDelay(buildBoardList(readBoard().posts, options || {}, currentBoardUser(), localIsGone));
  },

  /* 글 하나 + 댓글 + 이전글·다음글. countView면 이번 방문에서 처음 볼 때만 조회수 +1 */
  async get(id, countView) {
    const data = readBoard();
    const post = data.posts.find((p) => p.id === id);
    if (!post) return boardFail('삭제되었거나 없는 글이에요.');

    if (countView && firstViewThisVisit(id)) {
      post.views += 1;
      writeBoard(data);
    }

    // 이전글·다음글 (공지 제외, 번호 순)
    const normal = data.posts.filter((p) => p.category !== 'notice').map((p) => p.id).sort((a, b) => a - b);
    const index = normal.indexOf(id);
    const pick = (pid) => {
      const p = data.posts.find((x) => x.id === pid);
      return p ? { id: p.id, title: p.title } : null;
    };
    return boardDelay({
      ok: true,
      post: publicPost(post, currentBoardUser(), localIsGone, post.comments),
      prev: index > 0 ? pick(normal[index - 1]) : null,
      next: index >= 0 && index < normal.length - 1 ? pick(normal[index + 1]) : null
    });
  },

  async create(fields) {
    const user = currentBoardUser();
    if (!user) return boardFail('로그인한 다음에 글을 쓸 수 있어요.');
    const error = checkPostFields(fields);
    if (error) return boardFail(error.message, error.field);

    const data = readBoard();
    const post = {
      id: data.nextId++,
      category: fields.category,
      title: fields.title.trim(),
      content: fields.content.trim(),
      authorId: user.id,
      authorName: user.nickname,
      createdAt: Date.now(),
      updatedAt: null,
      views: 0,
      likes: [],
      comments: []
    };
    data.posts.push(post);
    if (!writeBoard(data)) return boardFail('저장 공간이 부족해서 글을 올리지 못했어요.');
    return boardDelay({ ok: true, id: post.id });
  },

  async update(id, fields) {
    const user = currentBoardUser();
    const data = readBoard();
    const post = data.posts.find((p) => p.id === id);
    if (!post) return boardFail('삭제되었거나 없는 글이에요.');
    if (!user || post.authorId !== user.id) return boardFail('내가 쓴 글만 고칠 수 있어요.');
    const error = checkPostFields(fields);
    if (error) return boardFail(error.message, error.field);

    post.category = fields.category;
    post.title = fields.title.trim();
    post.content = fields.content.trim();
    post.updatedAt = Date.now();
    if (!writeBoard(data)) return boardFail('저장하지 못했어요. 다시 시도해 주세요.');
    return boardDelay({ ok: true, id: post.id });
  },

  async remove(id) {
    const user = currentBoardUser();
    const data = readBoard();
    const post = data.posts.find((p) => p.id === id);
    if (!post) return boardFail('이미 삭제된 글이에요.');
    if (!user || post.authorId !== user.id) return boardFail('내가 쓴 글만 지울 수 있어요.');
    data.posts = data.posts.filter((p) => p.id !== id);
    writeBoard(data);
    return boardDelay({ ok: true });
  },

  /* 추천: 한 번 더 누르면 취소. 내 글은 추천할 수 없음 */
  async toggleLike(id) {
    const user = currentBoardUser();
    if (!user) return boardFail('로그인한 다음에 추천할 수 있어요.');
    const data = readBoard();
    const post = data.posts.find((p) => p.id === id);
    if (!post) return boardFail('삭제되었거나 없는 글이에요.');
    if (post.authorId === user.id) return boardFail('내 글은 추천할 수 없어요.');
    const liked = !post.likes.includes(user.id);
    post.likes = liked ? post.likes.concat(user.id) : post.likes.filter((u) => u !== user.id);
    writeBoard(data);
    return boardDelay({ ok: true, liked: liked, likeCount: post.likes.length });
  },

  async addComment(postId, content) {
    const user = currentBoardUser();
    if (!user) return boardFail('로그인한 다음에 댓글을 쓸 수 있어요.');
    const text = (content || '').trim();
    if (!text) return boardFail('댓글 내용을 입력해 주세요.');
    if (text.length > BOARD_LIMITS.commentMax) return boardFail('댓글은 ' + BOARD_LIMITS.commentMax + '자까지 쓸 수 있어요.');
    const data = readBoard();
    const post = data.posts.find((p) => p.id === postId);
    if (!post) return boardFail('삭제되었거나 없는 글이에요.');
    post.comments.push({ id: data.nextCommentId++, authorId: user.id, authorName: user.nickname, content: text, createdAt: Date.now() });
    writeBoard(data);
    return boardDelay({ ok: true });
  },

  async removeComment(postId, commentId) {
    const user = currentBoardUser();
    const data = readBoard();
    const post = data.posts.find((p) => p.id === postId);
    const comment = post && post.comments.find((c) => c.id === commentId);
    if (!comment) return boardFail('이미 삭제된 댓글이에요.');
    if (!user || comment.authorId !== user.id) return boardFail('내가 쓴 댓글만 지울 수 있어요.');
    post.comments = post.comments.filter((c) => c.id !== commentId);
    writeBoard(data);
    return boardDelay({ ok: true });
  }
};

/* ---------- Firebase(Firestore)에 저장하는 방식 ----------
   posts/{번호}: 글 (1번은 공지라서 조회수·댓글 수만)   posts/{번호}/comments/{번호}: 댓글
   meta/counter: 다음 글 번호   withdrawn/{아이디}: 탈퇴한 아이디   users/{아이디}: 닉네임 */
const BOARD_NOTICE_ID = 1;
let withdrawnCache = { at: 0, ids: null };

/* 탈퇴한 아이디 목록 (1분 동안 기억해서 읽기 횟수를 아낌) */
async function loadWithdrawn(c) {
  if (withdrawnCache.ids && Date.now() - withdrawnCache.at < 60000) return withdrawnCache.ids;
  const snap = await c.F.getDocs(c.F.collection(c.db, 'withdrawn'));
  withdrawnCache = { at: Date.now(), ids: new Set(snap.docs.map((d) => d.id)) };
  return withdrawnCache.ids;
}

/* 탈퇴 직후에는 목록을 새로 읽게 함 (auth.js가 부름) */
function resetWithdrawnCache() {
  withdrawnCache = { at: 0, ids: null };
}

function toMillis(value) {
  if (value && typeof value.toMillis === 'function') return value.toMillis();
  return typeof value === 'number' ? value : Date.now();
}

/* 공지(코드에 있는 내용 + 서버의 조회수·댓글 수) */
function cloudNotice(data) {
  const base = boardSeed().posts[0];
  delete base.comments; // 댓글 수는 서버의 commentCount로 셈
  return Object.assign(base, { views: (data && data.views) || 0, commentCount: (data && data.commentCount) || 0 });
}

/* Firestore 문서 → 이 브라우저 방식과 같은 모양의 글 */
function cloudPost(snap) {
  const d = snap.data();
  if (Number(snap.id) === BOARD_NOTICE_ID) return cloudNotice(d);
  return {
    id: Number(snap.id),
    category: d.category,
    title: d.title,
    content: d.content,
    authorId: d.authorId,
    authorName: d.authorName,
    createdAt: toMillis(d.createdAt),
    updatedAt: d.updatedAt ? toMillis(d.updatedAt) : null,
    views: d.views || 0,
    likes: d.likes || [],
    commentCount: d.commentCount || 0
  };
}

/* 화면의 로그인과 Firebase 로그인이 같은 사람일 때만 그 사람 (아니면 null) */
function cloudBoardUser(c) {
  const user = currentBoardUser();
  const firebaseUser = c.auth.currentUser;
  if (!user || !firebaseUser || firebaseUser.email !== idToEmail(user.id)) return null;
  return user;
}

function postRef(c, id) {
  return c.F.doc(c.db, 'posts', String(id));
}

async function readCloudPost(c, id) {
  const snap = await withTimeout(c.F.getDoc(postRef(c, id)));
  if (!snap.exists()) return id === BOARD_NOTICE_ID ? cloudNotice(null) : null;
  return cloudPost(snap);
}

function cloudFail(error, fallback) {
  return { ok: false, message: cloudMessage(error, fallback), field: '' };
}

const CloudBoard = {
  async list(c, options) {
    const [snap, gone] = await withTimeout(Promise.all([
      c.F.getDocs(c.F.collection(c.db, 'posts')),
      loadWithdrawn(c)
    ]));
    const posts = snap.docs.map(cloudPost);
    if (!posts.some((p) => p.id === BOARD_NOTICE_ID)) posts.push(cloudNotice(null)); // 아직 아무도 안 본 공지
    return buildBoardList(posts, options || {}, currentBoardUser(), (id) => gone.has(id));
  },

  async get(c, id, countView) {
    const post = await readCloudPost(c, id);
    if (!post) return boardFail('삭제되었거나 없는 글이에요.');

    if (countView && firstViewThisVisit(id)) {
      post.views += 1;
      // 조회수 +1 (기다리지 않음, 실패해도 글은 보여 줌). 공지 문서는 처음 볼 때 만들어짐
      c.F.setDoc(postRef(c, id), { views: c.F.increment(1) }, { merge: true }).catch(() => {});
    }

    const posts = c.F.collection(c.db, 'posts');
    const isNotice = id === BOARD_NOTICE_ID;
    const [commentSnap, gone, prevSnap, nextSnap] = await withTimeout(Promise.all([
      c.F.getDocs(c.F.query(c.F.collection(postRef(c, id), 'comments'), c.F.orderBy('createdAt'))),
      loadWithdrawn(c),
      isNotice ? null : c.F.getDocs(c.F.query(posts, c.F.where('no', '<', id), c.F.orderBy('no', 'desc'), c.F.limit(1))),
      isNotice ? null : c.F.getDocs(c.F.query(posts, c.F.where('no', '>', id), c.F.orderBy('no'), c.F.limit(1)))
    ]));
    const comments = commentSnap.docs.map((d) => {
      const data = d.data();
      return { id: Number(d.id), authorId: data.authorId, authorName: data.authorName, content: data.content, createdAt: toMillis(data.createdAt) };
    });
    const pick = (s) => (s && !s.empty ? { id: Number(s.docs[0].id), title: s.docs[0].data().title } : null);
    return {
      ok: true,
      post: publicPost(post, currentBoardUser(), (uid) => gone.has(uid), comments),
      prev: pick(prevSnap),
      next: pick(nextSnap)
    };
  },

  /* 새 글: 다음 번호를 읽고 그 번호로 글을 만든 뒤 번호를 1 올림 (동시에 써도 번호가 겹치지 않게 한 번에 처리) */
  async create(c, fields) {
    const user = cloudBoardUser(c);
    if (!user) return boardFail('로그인한 다음에 글을 쓸 수 있어요.');
    const error = checkPostFields(fields);
    if (error) return boardFail(error.message, error.field);
    const counter = c.F.doc(c.db, 'meta', 'counter');
    const id = await withTimeout(c.F.runTransaction(c.db, async (tx) => {
      const snap = await tx.get(counter);
      const no = snap.exists() ? snap.data().nextId : BOARD_NOTICE_ID + 1;
      tx.set(postRef(c, no), {
        no: no,
        category: fields.category,
        title: fields.title.trim(),
        content: fields.content.trim(),
        authorId: user.id,
        authorName: user.nickname,
        createdAt: c.F.serverTimestamp(),
        updatedAt: null,
        views: 0,
        likes: [],
        commentCount: 0
      });
      tx.set(counter, { nextId: no + 1 });
      return no;
    }));
    return { ok: true, id: id };
  },

  async update(c, id, fields) {
    const user = cloudBoardUser(c);
    const post = await readCloudPost(c, id);
    if (!post) return boardFail('삭제되었거나 없는 글이에요.');
    if (!user || post.authorId !== user.id) return boardFail('내가 쓴 글만 고칠 수 있어요.');
    const error = checkPostFields(fields);
    if (error) return boardFail(error.message, error.field);
    await withTimeout(c.F.updateDoc(postRef(c, id), {
      category: fields.category,
      title: fields.title.trim(),
      content: fields.content.trim(),
      updatedAt: c.F.serverTimestamp()
    }));
    return { ok: true, id: id };
  },

  /* 글 지우기: 댓글도 함께 지움 */
  async remove(c, id) {
    const user = cloudBoardUser(c);
    const post = await readCloudPost(c, id);
    if (!post) return boardFail('이미 삭제된 글이에요.');
    if (!user || post.authorId !== user.id) return boardFail('내가 쓴 글만 지울 수 있어요.');
    const comments = await withTimeout(c.F.getDocs(c.F.collection(postRef(c, id), 'comments')));
    const batch = c.F.writeBatch(c.db);
    comments.docs.forEach((d) => batch.delete(d.ref));
    batch.delete(postRef(c, id));
    await withTimeout(batch.commit());
    return { ok: true };
  },

  async toggleLike(c, id) {
    const user = cloudBoardUser(c);
    if (!user) return boardFail('로그인한 다음에 추천할 수 있어요.');
    const post = await readCloudPost(c, id);
    if (!post || post.category === 'notice') return boardFail('삭제되었거나 없는 글이에요.');
    if (post.authorId === user.id) return boardFail('내 글은 추천할 수 없어요.');
    const liked = !post.likes.includes(user.id);
    await withTimeout(c.F.updateDoc(postRef(c, id), {
      likes: liked ? c.F.arrayUnion(user.id) : c.F.arrayRemove(user.id)
    }));
    return { ok: true, liked: liked, likeCount: post.likes.length + (liked ? 1 : -1) };
  },

  /* 댓글 쓰기: 댓글과 글의 댓글 수(+1)를 한 번에 저장 */
  async addComment(c, postId, content) {
    const user = cloudBoardUser(c);
    if (!user) return boardFail('로그인한 다음에 댓글을 쓸 수 있어요.');
    const text = (content || '').trim();
    if (!text) return boardFail('댓글 내용을 입력해 주세요.');
    if (text.length > BOARD_LIMITS.commentMax) return boardFail('댓글은 ' + BOARD_LIMITS.commentMax + '자까지 쓸 수 있어요.');
    if (!(await readCloudPost(c, postId))) return boardFail('삭제되었거나 없는 글이에요.');
    const commentId = String(Date.now() * 1000 + Math.floor(Math.random() * 1000)); // 시간 순 번호 (겹치지 않게 뒤에 임의 숫자)
    const batch = c.F.writeBatch(c.db);
    batch.set(c.F.doc(c.db, 'posts', String(postId), 'comments', commentId), {
      authorId: user.id,
      authorName: user.nickname,
      content: text,
      createdAt: c.F.serverTimestamp()
    });
    batch.set(postRef(c, postId), { commentCount: c.F.increment(1) }, { merge: true });
    await withTimeout(batch.commit());
    return { ok: true };
  },

  async removeComment(c, postId, commentId) {
    const user = cloudBoardUser(c);
    const ref = c.F.doc(c.db, 'posts', String(postId), 'comments', String(commentId));
    const snap = await withTimeout(c.F.getDoc(ref));
    if (!snap.exists()) return boardFail('이미 삭제된 댓글이에요.');
    if (!user || snap.data().authorId !== user.id) return boardFail('내가 쓴 댓글만 지울 수 있어요.');
    const batch = c.F.writeBatch(c.db);
    batch.delete(ref);
    batch.set(postRef(c, postId), { commentCount: c.F.increment(-1) }, { merge: true });
    await withTimeout(batch.commit());
    return { ok: true };
  }
};

/* ---------- 화면에서 부르는 함수 (Firebase를 쓸 수 있으면 Firebase, 아니면 이 브라우저) ---------- */
function boardAction(name, fallbackMessage) {
  return async function (...args) {
    const c = typeof Cloud !== 'undefined' ? await Cloud.ready() : null;
    if (!c) return LocalBoard[name](...args);
    try {
      return await CloudBoard[name](c, ...args);
    } catch (e) {
      console.warn('게시판 서버 오류', e);
      return cloudFail(e, fallbackMessage);
    }
  };
}

const BoardStore = {
  list: boardAction('list', '글 목록을 불러오지 못했어요. 잠시 후 다시 시도해 주세요.'),
  get: boardAction('get', '글을 불러오지 못했어요. 잠시 후 다시 시도해 주세요.'),
  create: boardAction('create', '글을 올리지 못했어요. 잠시 후 다시 시도해 주세요.'),
  update: boardAction('update', '저장하지 못했어요. 다시 시도해 주세요.'),
  remove: boardAction('remove', '글을 지우지 못했어요. 다시 시도해 주세요.'),
  toggleLike: boardAction('toggleLike', '추천하지 못했어요. 다시 시도해 주세요.'),
  addComment: boardAction('addComment', '댓글을 올리지 못했어요. 다시 시도해 주세요.'),
  removeComment: boardAction('removeComment', '댓글을 지우지 못했어요. 다시 시도해 주세요.')
};
