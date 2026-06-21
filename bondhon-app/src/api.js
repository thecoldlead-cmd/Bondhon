import { supabase } from "./supabaseClient";

/* ---------- Auth ---------- */
export async function signUp(email, password, name) {
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: { data: { name } },
  });
  if (error) throw error;
  return data;
}
export async function signIn(email, password) {
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) throw error;
  return data;
}
export async function signOut() {
  await supabase.auth.signOut();
}
export async function getMyProfile(userId) {
  const { data } = await supabase.from("profiles").select("*").eq("id", userId).maybeSingle();
  return data;
}

/* ---------- Images ---------- */
export async function uploadImages(files, userId) {
  const urls = [];
  for (const file of files) {
    const ext = file.name.split(".").pop() || "jpg";
    const path = `${userId}/${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;
    const { error } = await supabase.storage.from("post-images").upload(path, file);
    if (error) throw error;
    const { data } = supabase.storage.from("post-images").getPublicUrl(path);
    urls.push(data.publicUrl);
  }
  return urls;
}

/* ---------- Posts ---------- */
const POST_SELECT = `
  id, text, images, shared_from, created_at,
  author:author_id ( id, name, avatar_color ),
  comments ( id, text, created_at, author:author_id ( id, name, avatar_color ) ),
  reactions ( type, user_id )
`;

export async function fetchPosts() {
  const { data, error } = await supabase
    .from("posts")
    .select(POST_SELECT)
    .order("created_at", { ascending: false });
  if (error) throw error;
  return data || [];
}

export async function createPost({ authorId, text, images, sharedFrom }) {
  const { error } = await supabase.from("posts").insert({
    author_id: authorId,
    text: text || null,
    images: images || [],
    shared_from: sharedFrom || null,
  });
  if (error) throw error;
}

/* ---------- Comments ---------- */
export async function addComment({ postId, authorId, text }) {
  const { error } = await supabase.from("comments").insert({
    post_id: postId,
    author_id: authorId,
    text,
  });
  if (error) throw error;
}

/* ---------- Reactions (toggle) ---------- */
export async function toggleReaction({ postId, userId, type }) {
  const { data: existing } = await supabase
    .from("reactions")
    .select("id, type")
    .eq("post_id", postId)
    .eq("user_id", userId)
    .maybeSingle();

  if (existing && existing.type === type) {
    await supabase.from("reactions").delete().eq("id", existing.id);
  } else if (existing) {
    await supabase.from("reactions").update({ type }).eq("id", existing.id);
  } else {
    await supabase.from("reactions").insert({ post_id: postId, user_id: userId, type });
  }
}
