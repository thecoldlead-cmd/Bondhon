import React, { useState, useRef, useEffect, useCallback } from "react";
import {
  MessageCircle, Image as ImageIcon, Send, X, Home, Search, Bell,
  Users, Bookmark, Clock3, Video, UserPlus, Settings, RefreshCw, LogOut,
  Share2, ArrowLeft,
} from "lucide-react";
import { supabase } from "./supabaseClient";
import {
  signUp, signIn, signOut, getMyProfile, uploadImages,
  fetchPosts, createPost, addComment, toggleReaction,
} from "./api";

/* ---------- Brand tokens ---------- */
const C = {
  primary: "#0F766E", primaryDark: "#0B544E", accent: "#EA5A3D",
  bg: "#EEF1F0", card: "#FFFFFF", ink: "#1B2B29", sub: "#6B7B79", line: "#E3E8E7",
};
const REACTIONS = [
  { key: "bah", emoji: "👏", label: "বাহ", tint: "#2563EB" },
  { key: "maya", emoji: "❤️", label: "মায়া", tint: "#EA5A3D" },
  { key: "moja", emoji: "😄", label: "মজা", tint: "#F59E0B" },
  { key: "vabalo", emoji: "🤔", label: "ভাবালো", tint: "#7C3AED" },
  { key: "jos", emoji: "🔥", label: "জোস", tint: "#DC2626" },
];
const reactionOf = (k) => REACTIONS.find((r) => r.key === k);

/* ---------- Helpers: normalize Supabase row to UI shape ---------- */
function relTime(iso) {
  const s = Math.floor((Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return "এইমাত্র";
  if (s < 3600) return `${Math.floor(s / 60)} মিনিট আগে`;
  if (s < 86400) return `${Math.floor(s / 3600)} ঘণ্টা আগে`;
  return `${Math.floor(s / 86400)} দিন আগে`;
}
function normalize(p, myId) {
  const reactions = { bah: 0, maya: 0, moja: 0, vabalo: 0, jos: 0 };
  let myReaction = null;
  (p.reactions || []).forEach((r) => {
    reactions[r.type] = (reactions[r.type] || 0) + 1;
    if (r.user_id === myId) myReaction = r.type;
  });
  const comments = (p.comments || [])
    .sort((a, b) => new Date(a.created_at) - new Date(b.created_at))
    .map((c) => ({ id: c.id, author: c.author?.name || "বন্ধু", avatarColor: c.author?.avatar_color, text: c.text }));
  return {
    id: p.id,
    author: p.author?.name || "বন্ধু",
    avatarColor: p.author?.avatar_color,
    time: relTime(p.created_at),
    text: p.text,
    images: p.images || [],
    sharedFrom: p.shared_from || null,
    reactions, myReaction, comments,
  };
}

/* ---------- Atoms ---------- */
const AVATAR_COLORS = ["#0F766E", "#EA5A3D", "#7C3AED", "#2563EB", "#D97706", "#DB2777"];
function Avatar({ name, size = 40, color, ring, onClick }) {
  const initial = (name || "?").trim().charAt(0).toUpperCase();
  const bg = color || AVATAR_COLORS[(name?.length || 0) % AVATAR_COLORS.length];
  const el = (
    <div onClick={onClick} className={"flex items-center justify-center rounded-full font-semibold text-white shrink-0 " + (onClick ? "cursor-pointer" : "")}
      style={{ width: size, height: size, background: bg, fontSize: size * 0.42 }}>{initial}</div>
  );
  if (!ring) return el;
  return (<div className="rounded-full p-[2px]" style={{ background: `linear-gradient(135deg, ${C.primary}, ${C.accent})` }}>
    <div className="rounded-full p-[2px]" style={{ background: C.card }}>{el}</div></div>);
}
function Logo({ onClick }) {
  return (
    <button onClick={onClick} className="flex items-center gap-2">
      <svg width="30" height="30" viewBox="0 0 32 32" fill="none">
        <circle cx="12" cy="16" r="7.5" stroke={C.primary} strokeWidth="2.6" />
        <circle cx="20" cy="16" r="7.5" stroke={C.accent} strokeWidth="2.6" />
      </svg>
      <span style={{ color: C.ink, fontWeight: 700, fontSize: 22, letterSpacing: "-0.5px" }}>বন্ধন</span>
    </button>
  );
}
function ImageGrid({ images, onOpen }) {
  if (!images.length) return null;
  if (images.length === 1)
    return <img src={images[0]} alt="" onClick={() => onOpen?.(images[0])} className="w-full mt-3 max-h-[28rem] object-cover cursor-pointer" />;
  return (
    <div className="mt-3 grid grid-cols-2 gap-0.5">
      {images.slice(0, 4).map((im, i) => (
        <div key={i} className="relative">
          <img src={im} alt="" onClick={() => onOpen?.(im)} className="w-full h-44 object-cover cursor-pointer" />
          {i === 3 && images.length > 4 && (
            <div className="absolute inset-0 flex items-center justify-center text-white text-2xl font-bold" style={{ background: "rgba(0,0,0,0.5)" }}>+{images.length - 4}</div>
          )}
        </div>
      ))}
    </div>
  );
}
function ReactionPicker({ onPick, onClose }) {
  return (
    <div className="absolute bottom-full left-0 mb-2 flex gap-1 rounded-full px-2 py-1.5 shadow-lg" style={{ background: C.card, border: `1px solid ${C.line}`, zIndex: 20 }} onMouseLeave={onClose}>
      {REACTIONS.map((r) => <button key={r.key} onClick={() => onPick(r.key)} title={r.label} className="text-2xl transition-transform hover:-translate-y-1 hover:scale-125 px-0.5" style={{ lineHeight: 1 }}>{r.emoji}</button>)}
    </div>
  );
}
function SharedPreview({ src, onProfile }) {
  const imgs = src.images || [];
  return (
    <div className="mx-4 mt-3 rounded-xl overflow-hidden" style={{ border: `1px solid ${C.line}` }}>
      <div className="flex items-center gap-2 px-3 pt-3">
        <Avatar name={src.author} size={28} color={src.avatarColor} onClick={() => onProfile?.(src.author)} />
        <span style={{ color: C.ink, fontWeight: 600, fontSize: 13 }}>{src.author}</span>
      </div>
      {src.text && <p className="px-3 pt-1.5 pb-1" style={{ color: C.ink, fontSize: 14 }}>{src.text}</p>}
      {imgs[0] && <img src={imgs[0]} alt="" className="w-full max-h-60 object-cover" />}
    </div>
  );
}

/* ---------- Post ---------- */
function PostCard({ post, me, onReact, onComment, onShare, onProfile, onOpenImg }) {
  const [pickerOpen, setPickerOpen] = useState(false);
  const [showComments, setShowComments] = useState(false);
  const [draft, setDraft] = useState("");
  const imgs = post.images || [];
  const totalReacts = Object.values(post.reactions).reduce((a, b) => a + b, 0);
  const topReacts = Object.entries(post.reactions).filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k]) => reactionOf(k));
  const mine = post.myReaction ? reactionOf(post.myReaction) : null;
  const submitComment = () => { const t = draft.trim(); if (!t) return; onComment(post.id, t); setDraft(""); setShowComments(true); };
  return (
    <div className="rounded-2xl mb-4" style={{ background: C.card, border: `1px solid ${C.line}` }}>
      <div className="flex items-center gap-3 px-4 pt-4">
        <Avatar name={post.author} color={post.avatarColor} onClick={() => onProfile(post.author)} />
        <div className="leading-tight">
          <div style={{ color: C.ink, fontWeight: 600 }} className="cursor-pointer" onClick={() => onProfile(post.author)}>{post.author}</div>
          <div style={{ color: C.sub, fontSize: 12 }}>{post.time}{post.sharedFrom ? " · একটি পোস্ট শেয়ার করেছে" : ""}</div>
        </div>
      </div>
      {post.text && <p className="px-4 pt-3" style={{ color: C.ink, fontSize: 15, lineHeight: 1.6 }}>{post.text}</p>}
      {post.sharedFrom ? <SharedPreview src={post.sharedFrom} onProfile={onProfile} /> : <ImageGrid images={imgs} onOpen={onOpenImg} />}
      {(totalReacts > 0 || post.comments.length > 0) && (
        <div className="flex items-center justify-between px-4 pt-3 pb-2" style={{ fontSize: 13, color: C.sub }}>
          <div className="flex items-center gap-1">{topReacts.map((r) => <span key={r.key} className="text-base">{r.emoji}</span>)}{totalReacts > 0 && <span className="ml-1">{totalReacts}</span>}</div>
          {post.comments.length > 0 && <button onClick={() => setShowComments((s) => !s)}>{post.comments.length} কমেন্ট</button>}
        </div>
      )}
      <div className="flex mx-3 my-1 border-t" style={{ borderColor: C.line }}>
        <div className="relative flex-1">
          {pickerOpen && <ReactionPicker onPick={(k) => { onReact(post.id, k); setPickerOpen(false); }} onClose={() => setPickerOpen(false)} />}
          <button onClick={() => (mine ? onReact(post.id, mine.key) : setPickerOpen((o) => !o))}
            className="w-full flex items-center justify-center gap-1.5 py-2.5 rounded-lg transition-colors hover:bg-gray-50"
            style={{ color: mine ? mine.tint : C.sub, fontSize: 13, fontWeight: 600 }}>
            <span className="text-lg">{mine ? mine.emoji : "🤍"}</span>{mine ? mine.label : "রিঅ্যাক্ট"}
          </button>
        </div>
        <button onClick={() => setShowComments((s) => !s)} className="flex-1 flex items-center justify-center gap-1.5 py-2.5 rounded-lg transition-colors hover:bg-gray-50" style={{ color: C.sub, fontSize: 13, fontWeight: 600 }}><MessageCircle size={17} /> কমেন্ট</button>
        <button onClick={() => onShare(post)} className="flex-1 flex items-center justify-center gap-1.5 py-2.5 rounded-lg transition-colors hover:bg-gray-50" style={{ color: C.sub, fontSize: 13, fontWeight: 600 }}><Share2 size={17} /> শেয়ার</button>
      </div>
      {showComments && (
        <div className="px-4 pb-4 pt-1">
          {post.comments.map((c) => (
            <div key={c.id} className="flex items-start gap-2 mb-2">
              <Avatar name={c.author} size={30} color={c.avatarColor} onClick={() => onProfile(c.author)} />
              <div className="rounded-2xl px-3 py-2" style={{ background: C.bg, maxWidth: "85%" }}>
                <div style={{ color: C.ink, fontWeight: 600, fontSize: 13 }}>{c.author}</div>
                <div style={{ color: C.ink, fontSize: 14 }}>{c.text}</div>
              </div>
            </div>
          ))}
          <div className="flex items-center gap-2 mt-2">
            <Avatar name={me.name} size={30} color={me.avatar_color} />
            <div className="flex-1 flex items-center rounded-full px-3" style={{ background: C.bg }}>
              <input value={draft} onChange={(e) => setDraft(e.target.value)} onKeyDown={(e) => e.key === "Enter" && submitComment()} placeholder="একটা কমেন্ট লেখো…" className="flex-1 bg-transparent py-2 outline-none" style={{ fontSize: 14, color: C.ink }} />
              <button onClick={submitComment} style={{ color: C.primary }}><Send size={18} /></button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/* ---------- Composer ---------- */
function Composer({ me, onPost, posting }) {
  const [text, setText] = useState("");
  const [files, setFiles] = useState([]);     // File objects
  const [previews, setPreviews] = useState([]);
  const fileRef = useRef(null);
  const pick = (e) => {
    const chosen = Array.from(e.target.files || []); if (!chosen.length) return;
    setFiles((x) => [...x, ...chosen]);
    chosen.forEach((f) => { const r = new FileReader(); r.onload = () => setPreviews((p) => [...p, r.result]); r.readAsDataURL(f); });
    e.target.value = "";
  };
  const removeAt = (i) => { setFiles((x) => x.filter((_, j) => j !== i)); setPreviews((x) => x.filter((_, j) => j !== i)); };
  const submit = async () => {
    if (!text.trim() && !files.length) return;
    await onPost(text.trim(), files);
    setText(""); setFiles([]); setPreviews([]);
  };
  return (
    <div className="rounded-2xl mb-4 p-4" style={{ background: C.card, border: `1px solid ${C.line}` }}>
      <div className="flex items-start gap-3">
        <Avatar name={me.name} color={me.avatar_color} />
        <textarea value={text} onChange={(e) => setText(e.target.value)} placeholder={`কী ভাবছ, ${me.name}?`} rows={2} className="flex-1 resize-none outline-none pt-2" style={{ fontSize: 16, color: C.ink }} />
      </div>
      {previews.length > 0 && (
        <div className="grid grid-cols-3 gap-2 mt-3">
          {previews.map((im, i) => (
            <div key={i} className="relative">
              <img src={im} alt="" className="w-full h-24 object-cover rounded-lg" />
              <button onClick={() => removeAt(i)} className="absolute top-1 right-1 rounded-full p-1 text-white" style={{ background: "rgba(0,0,0,0.6)" }}><X size={12} /></button>
            </div>
          ))}
        </div>
      )}
      <div className="flex items-center justify-between mt-3 pt-3 border-t" style={{ borderColor: C.line }}>
        <button onClick={() => fileRef.current?.click()} className="flex items-center gap-2 px-3 py-2 rounded-lg transition-colors hover:bg-gray-50" style={{ color: C.primary, fontWeight: 600, fontSize: 14 }}><ImageIcon size={18} /> ছবি</button>
        <input ref={fileRef} type="file" accept="image/*" multiple onChange={pick} className="hidden" />
        <button onClick={submit} className="flex items-center gap-2 px-5 py-2 rounded-full text-white font-semibold transition-opacity disabled:opacity-40" style={{ background: C.primary, fontSize: 14 }} disabled={posting || (!text.trim() && !files.length)}>{posting ? "পোস্ট হচ্ছে…" : "পোস্ট"} <Send size={16} /></button>
      </div>
    </div>
  );
}

/* ---------- Share modal ---------- */
function ShareModal({ me, src, onConfirm, onClose }) {
  const [caption, setCaption] = useState("");
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center px-4" style={{ background: "rgba(0,0,0,0.45)" }} onClick={onClose}>
      <div className="rounded-2xl w-full max-w-md p-4" style={{ background: C.card }} onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-3"><span style={{ color: C.ink, fontWeight: 700, fontSize: 18 }}>শেয়ার করো</span><button onClick={onClose} style={{ color: C.sub }}><X size={20} /></button></div>
        <div className="flex items-center gap-2 mb-2"><Avatar name={me.name} size={34} color={me.avatar_color} /><span style={{ color: C.ink, fontWeight: 600 }}>{me.name}</span></div>
        <textarea value={caption} onChange={(e) => setCaption(e.target.value)} rows={2} placeholder="কিছু লেখো (ঐচ্ছিক)…" className="w-full resize-none outline-none mb-2" style={{ fontSize: 15, color: C.ink }} />
        <SharedPreview src={src} />
        <button onClick={() => onConfirm(caption.trim())} className="w-full mt-4 py-2.5 rounded-full text-white font-semibold" style={{ background: C.primary }}>এখন শেয়ার করো</button>
      </div>
    </div>
  );
}

/* ---------- Sidebars ---------- */
function LeftNav({ me, onLogout, onProfile }) {
  const items = [{ icon: Users, label: "বন্ধুরা" }, { icon: Clock3, label: "স্মৃতি" }, { icon: Bookmark, label: "সেভ করা" }, { icon: Video, label: "ভিডিও" }, { icon: Settings, label: "সেটিংস" }];
  return (
    <aside className="hidden lg:block w-64 shrink-0 sticky top-20 self-start">
      <button onClick={() => onProfile(me.name)} className="flex items-center gap-3 px-3 py-2 rounded-xl mb-1 w-full hover:bg-white"><Avatar name={me.name} size={36} color={me.avatar_color} /><span style={{ color: C.ink, fontWeight: 600 }}>{me.name}</span></button>
      {items.map((it) => <div key={it.label} className="flex items-center gap-3 px-3 py-2.5 rounded-xl cursor-pointer hover:bg-white"><it.icon size={22} style={{ color: C.primary }} /><span style={{ color: C.ink, fontWeight: 500 }}>{it.label}</span></div>)}
      <button onClick={onLogout} className="flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-white w-full"><LogOut size={22} style={{ color: C.accent }} /><span style={{ color: C.ink, fontWeight: 500 }}>লগআউট</span></button>
    </aside>
  );
}
function RightPanel() {
  return (
    <aside className="hidden xl:block w-72 shrink-0 sticky top-20 self-start">
      <div className="rounded-2xl p-4" style={{ background: C.card, border: `1px solid ${C.line}` }}>
        <div style={{ color: C.sub, fontWeight: 600, fontSize: 13 }} className="mb-2">বন্ধন সম্পর্কে</div>
        <p style={{ color: C.sub, fontSize: 13, lineHeight: 1.6 }}>এখানে যা পোস্ট হয় তা সব বন্ধুরা দেখতে পায়। ভালো থেকো, সুন্দর কথা ছড়িয়ে দাও 🪢</p>
      </div>
    </aside>
  );
}

/* ---------- Profile ---------- */
function ProfilePage({ name, posts, me, onBack, onReact, onComment, onShare, onProfile, onOpenImg }) {
  const userPosts = posts.filter((p) => p.author === name);
  const totalReceived = userPosts.reduce((s, p) => s + Object.values(p.reactions).reduce((a, b) => a + b, 0), 0);
  const c0 = userPosts[0];
  return (
    <main className="w-full max-w-xl">
      <div className="rounded-2xl overflow-hidden mb-4" style={{ background: C.card, border: `1px solid ${C.line}` }}>
        <div className="h-32" style={{ background: `linear-gradient(120deg, ${C.primary}, ${C.accent})` }} />
        <div className="px-5 pb-4 -mt-10">
          <div className="inline-block rounded-full p-1" style={{ background: C.card }}><Avatar name={name} size={84} color={c0?.avatarColor} /></div>
          <div className="flex items-end justify-between mt-1">
            <div><h2 style={{ color: C.ink, fontWeight: 700, fontSize: 24 }}>{name}</h2><p style={{ color: C.sub, fontSize: 14 }}>{userPosts.length} পোস্ট · {totalReceived} রিঅ্যাকশন পেয়েছে</p></div>
            <button onClick={onBack} className="flex items-center gap-1 px-3 py-2 rounded-full" style={{ background: C.bg, color: C.ink, fontSize: 13, fontWeight: 600 }}><ArrowLeft size={16} /> ফিরে যাও</button>
          </div>
        </div>
      </div>
      {userPosts.length === 0 ? (
        <div className="rounded-2xl p-8 text-center" style={{ background: C.card, border: `1px solid ${C.line}`, color: C.sub }}>এখনো কোনো পোস্ট নেই।</div>
      ) : userPosts.map((post) => <PostCard key={post.id} post={post} me={me} onReact={onReact} onComment={onComment} onShare={onShare} onProfile={onProfile} onOpenImg={onOpenImg} />)}
    </main>
  );
}

/* ---------- Auth screen ---------- */
function AuthScreen() {
  const [mode, setMode] = useState("login"); // login | signup
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [info, setInfo] = useState("");

  const submit = async () => {
    setErr(""); setInfo(""); setBusy(true);
    try {
      if (mode === "signup") {
        if (!name.trim()) throw new Error("নাম লেখো");
        await signUp(email.trim(), password, name.trim());
        setInfo("অ্যাকাউন্ট তৈরি হয়েছে! ইমেইল confirmation চালু থাকলে ইনবক্স দেখো, নাহলে এখনই লগইন করো।");
        setMode("login");
      } else {
        await signIn(email.trim(), password);
      }
    } catch (e) {
      setErr(e.message || "কিছু একটা ভুল হলো");
    } finally { setBusy(false); }
  };

  return (
    <div className="min-h-screen flex items-center justify-center px-4" style={{ background: C.bg }}>
      <div className="rounded-3xl p-8 w-full max-w-sm" style={{ background: C.card, border: `1px solid ${C.line}` }}>
        <div className="flex flex-col items-center mb-5 text-center">
          <svg width="56" height="56" viewBox="0 0 32 32" fill="none"><circle cx="12" cy="16" r="7.5" stroke={C.primary} strokeWidth="2.6" /><circle cx="20" cy="16" r="7.5" stroke={C.accent} strokeWidth="2.6" /></svg>
          <h1 style={{ color: C.ink, fontWeight: 700, fontSize: 28 }}>বন্ধন</h1>
          <p style={{ color: C.sub, fontSize: 14 }}>সম্পর্কের গিঁট</p>
        </div>
        {mode === "signup" && (
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="তোমার নাম" className="w-full rounded-xl px-4 py-3 outline-none mb-3" style={{ border: `1px solid ${C.line}`, fontSize: 15 }} />
        )}
        <input value={email} onChange={(e) => setEmail(e.target.value)} type="email" placeholder="ইমেইল" className="w-full rounded-xl px-4 py-3 outline-none mb-3" style={{ border: `1px solid ${C.line}`, fontSize: 15 }} />
        <input value={password} onChange={(e) => setPassword(e.target.value)} onKeyDown={(e) => e.key === "Enter" && submit()} type="password" placeholder="পাসওয়ার্ড (৬+ অক্ষর)" className="w-full rounded-xl px-4 py-3 outline-none mb-4" style={{ border: `1px solid ${C.line}`, fontSize: 15 }} />
        {err && <div className="mb-3 text-sm" style={{ color: "#DC2626" }}>{err}</div>}
        {info && <div className="mb-3 text-sm" style={{ color: C.primary }}>{info}</div>}
        <button onClick={submit} disabled={busy} className="w-full py-3 rounded-xl text-white font-semibold disabled:opacity-50" style={{ background: C.primary }}>
          {busy ? "অপেক্ষা করো…" : mode === "login" ? "লগইন করো" : "অ্যাকাউন্ট খোলো"}
        </button>
        <button onClick={() => { setMode(mode === "login" ? "signup" : "login"); setErr(""); setInfo(""); }} className="w-full mt-3 text-sm" style={{ color: C.sub }}>
          {mode === "login" ? "নতুন? অ্যাকাউন্ট খোলো" : "আগে থেকেই আছে? লগইন করো"}
        </button>
      </div>
    </div>
  );
}

/* ---------- App ---------- */
export default function App() {
  const [session, setSession] = useState(undefined); // undefined=loading
  const [me, setMe] = useState(null);
  const [posts, setPosts] = useState([]);
  const [loadingFeed, setLoadingFeed] = useState(true);
  const [posting, setPosting] = useState(false);
  const [view, setView] = useState({ type: "feed" });
  const [shareSrc, setShareSrc] = useState(null);
  const [lightbox, setLightbox] = useState(null);

  const myId = session?.user?.id;

  const refreshFeed = useCallback(async () => {
    try {
      const rows = await fetchPosts();
      setPosts(rows.map((r) => normalize(r, myId)));
    } catch (e) { console.error(e); }
    setLoadingFeed(false);
  }, [myId]);

  // auth bootstrap
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => sub.subscription.unsubscribe();
  }, []);

  // load profile + feed on login
  useEffect(() => {
    if (!session) { setMe(null); return; }
    getMyProfile(session.user.id).then((p) => setMe(p || { id: session.user.id, name: "বন্ধু" }));
    setLoadingFeed(true);
    refreshFeed();
  }, [session, refreshFeed]);

  // realtime: refetch on any change
  useEffect(() => {
    if (!session) return;
    const ch = supabase
      .channel("bondhon-changes")
      .on("postgres_changes", { event: "*", schema: "public", table: "posts" }, refreshFeed)
      .on("postgres_changes", { event: "*", schema: "public", table: "comments" }, refreshFeed)
      .on("postgres_changes", { event: "*", schema: "public", table: "reactions" }, refreshFeed)
      .subscribe();
    return () => supabase.removeChannel(ch);
  }, [session, refreshFeed]);

  const goProfile = (name) => { setView({ type: "profile", name }); window.scrollTo(0, 0); };

  const addPost = async (text, files) => {
    setPosting(true);
    try {
      const images = files.length ? await uploadImages(files, myId) : [];
      await createPost({ authorId: myId, text, images, sharedFrom: null });
      await refreshFeed();
    } catch (e) { alert("পোস্ট করা গেল না: " + e.message); }
    setPosting(false);
  };
  const react = async (postId, key) => {
    // optimistic
    setPosts((ps) => ps.map((p) => {
      if (p.id !== postId) return p;
      const r = { ...p.reactions }; const prev = p.myReaction;
      let next = key;
      if (prev === key) { r[key] = Math.max(0, r[key] - 1); next = null; }
      else { if (prev) r[prev] = Math.max(0, r[prev] - 1); r[key] = (r[key] || 0) + 1; }
      return { ...p, reactions: r, myReaction: next };
    }));
    try { await toggleReaction({ postId, userId: myId, type: key }); } catch (e) { console.error(e); refreshFeed(); }
  };
  const comment = async (postId, text) => {
    try { await addComment({ postId, authorId: myId, text }); await refreshFeed(); } catch (e) { alert(e.message); }
  };
  const doShare = async (caption) => {
    const orig = shareSrc.sharedFrom || shareSrc;
    try {
      await createPost({ authorId: myId, text: caption, images: [], sharedFrom: { author: orig.author, avatarColor: orig.avatarColor, text: orig.text, images: orig.images || [] } });
      setShareSrc(null); setView({ type: "feed" }); await refreshFeed();
    } catch (e) { alert(e.message); }
  };
  const logout = async () => { await signOut(); setView({ type: "feed" }); };

  if (session === undefined) return <div className="min-h-screen flex items-center justify-center" style={{ background: C.bg }}><RefreshCw className="animate-spin" style={{ color: C.primary }} size={28} /></div>;
  if (!session) return <AuthScreen />;
  if (!me) return <div className="min-h-screen flex items-center justify-center" style={{ background: C.bg }}><RefreshCw className="animate-spin" style={{ color: C.primary }} size={28} /></div>;

  return (
    <div style={{ background: C.bg, minHeight: "100vh" }}>
      <header className="sticky top-0 z-30 flex items-center justify-between gap-3 px-4 py-2" style={{ background: C.card, borderBottom: `1px solid ${C.line}` }}>
        <div className="flex items-center gap-3 flex-1">
          <Logo onClick={() => setView({ type: "feed" })} />
          <div className="hidden sm:flex items-center gap-2 rounded-full px-3 py-2 max-w-xs flex-1" style={{ background: C.bg }}>
            <Search size={17} style={{ color: C.sub }} /><input placeholder="বন্ধনে খুঁজুন" className="bg-transparent outline-none flex-1" style={{ fontSize: 14, color: C.ink }} />
          </div>
        </div>
        <div className="flex items-center gap-1">
          <button onClick={() => { setLoadingFeed(true); refreshFeed(); }} title="রিফ্রেশ" className="p-2 rounded-full hover:bg-gray-100" style={{ color: C.sub }}><RefreshCw size={18} className={loadingFeed ? "animate-spin" : ""} /></button>
          <button onClick={() => setView({ type: "feed" })} className="p-2 rounded-full hover:bg-gray-100" style={{ color: C.sub }}><Home size={20} /></button>
          <button className="p-2 rounded-full hover:bg-gray-100" style={{ color: C.sub }}><Bell size={20} /></button>
          <Avatar name={me.name} size={34} color={me.avatar_color} onClick={() => goProfile(me.name)} />
        </div>
      </header>

      <div className="flex justify-center gap-6 px-3 lg:px-6 py-4 max-w-7xl mx-auto">
        <LeftNav me={me} onLogout={logout} onProfile={goProfile} />
        {view.type === "profile" ? (
          <ProfilePage name={view.name} posts={posts} me={me} onBack={() => setView({ type: "feed" })} onReact={react} onComment={comment} onShare={setShareSrc} onProfile={goProfile} onOpenImg={setLightbox} />
        ) : (
          <main className="w-full max-w-xl">
            <Composer me={me} onPost={addPost} posting={posting} />
            {loadingFeed && posts.length === 0 ? (
              <div className="text-center py-10" style={{ color: C.sub }}><RefreshCw className="animate-spin inline mb-2" size={22} /><div>ফিড লোড হচ্ছে…</div></div>
            ) : posts.length === 0 ? (
              <div className="rounded-2xl p-8 text-center" style={{ background: C.card, border: `1px solid ${C.line}`, color: C.sub }}>এখনো কোনো পোস্ট নেই। তুমিই প্রথম কিছু লেখো!</div>
            ) : posts.map((post) => <PostCard key={post.id} post={post} me={me} onReact={react} onComment={comment} onShare={setShareSrc} onProfile={goProfile} onOpenImg={setLightbox} />)}
            <div className="text-center py-6" style={{ color: C.sub, fontSize: 13 }}>🪢 বন্ধন — সম্পর্কের গিঁট</div>
          </main>
        )}
        <RightPanel />
      </div>

      {shareSrc && <ShareModal me={me} src={shareSrc.sharedFrom || shareSrc} onConfirm={doShare} onClose={() => setShareSrc(null)} />}
      {lightbox && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: "rgba(0,0,0,0.9)" }} onClick={() => setLightbox(null)}>
          <button className="absolute top-4 right-4 text-white p-2" onClick={() => setLightbox(null)}><X size={26} /></button>
          <img src={lightbox} alt="" className="max-w-full max-h-full object-contain rounded-lg" />
        </div>
      )}
    </div>
  );
}
