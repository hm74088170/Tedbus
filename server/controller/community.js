const Post = require("../models/post");
const { isModerator } = require("../middleware/auth");

const HIDE_THRESHOLD = 3;
const HIGHLIGHT_SCORE = Number(process.env.COMMUNITY_HIGHLIGHT_SCORE || 5);
const TOPICS = ["routes", "destinations", "advice", "general"];
const TYPES = ["story", "tip", "discussion"];
const MAX_IMAGES = 4;
const MAX_IMAGE_CHARS = 900000; // ~650KB base64

const score = (p) => p.likes.length + 2 * p.comments.filter((c) => c.status === "visible").length;

function shape(p, viewerId, full) {
  const visibleComments = p.comments.filter((c) => c.status === "visible");
  const s = score(p);
  return {
    _id: p._id,
    authorId: p.authorId,
    authorName: p.authorName,
    authorPicture: p.authorPicture,
    type: p.type,
    topic: p.topic,
    routeTag: p.routeTag,
    title: p.title,
    body: p.body,
    images: p.images,
    likes: p.likes.length,
    liked: viewerId ? p.likes.includes(viewerId) : false,
    commentCount: visibleComments.length,
    comments: full
      ? visibleComments.map((c) => ({
          _id: c._id, authorId: c.authorId, authorName: c.authorName, authorPicture: c.authorPicture,
          text: c.text, createdAt: c.createdAt, mine: viewerId === c.authorId,
        }))
      : undefined,
    score: s,
    highlighted: s >= HIGHLIGHT_SCORE,
    mine: viewerId === p.authorId,
    status: p.status,
    createdAt: p.createdAt,
  };
}
const viewer = (req) => (req.customer ? String(req.customer._id) : null);
const clean = (s, max) => String(s || "").trim().slice(0, max);

exports.list = async (req, res) => {
  const { topic, type, q, sort } = req.query;
  const limit = Math.min(Number(req.query.limit) || 10, 30);
  const page = Math.max(Number(req.query.page) || 1, 1);
  const filter = { status: "visible" };
  if (TOPICS.includes(topic)) filter.topic = topic;
  if (TYPES.includes(type)) filter.type = type;
  if (q) {
    const rx = new RegExp(String(q).replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
    filter.$or = [{ title: rx }, { body: rx }, { routeTag: rx }];
  }
  let posts = await Post.find(filter).sort({ createdAt: -1 }).lean();
  if (sort === "popular") posts.sort((a, b) => score(b) - score(a) || b.createdAt - a.createdAt);
  const total = posts.length;
  posts = posts.slice((page - 1) * limit, page * limit);
  res.json({ items: posts.map((p) => shape(p, viewer(req))), total, page, limit });
};

exports.popular = async (req, res) => {
  const since = new Date(Date.now() - 30 * 24 * 3600 * 1000);
  const posts = await Post.find({ status: "visible", createdAt: { $gte: since } }).lean();
  posts.sort((a, b) => score(b) - score(a));
  res.json(posts.slice(0, 5).filter((p) => score(p) > 0).map((p) => shape(p, viewer(req))));
};

exports.get = async (req, res) => {
  const p = await Post.findById(req.params.id).lean();
  if (!p || p.status !== "visible") return res.status(404).json({ error: "not_found" });
  res.json(shape(p, viewer(req), true));
};

exports.create = async (req, res) => {
  const { type, topic, routeTag, title, body, images } = req.body || {};
  const t = clean(title, 140);
  const b = clean(body, 5000);
  if (t.length < 3 || b.length < 10) return res.status(400).json({ error: "post_too_short" });
  const imgs = Array.isArray(images) ? images.slice(0, MAX_IMAGES) : [];
  for (const i of imgs) {
    const ok = typeof i === "string" && i.length <= MAX_IMAGE_CHARS && /^(data:image\/(png|jpe?g|webp|gif);base64,|https:\/\/)/i.test(i);
    if (!ok) return res.status(400).json({ error: "invalid_image" });
  }
  const post = await Post.create({
    authorId: String(req.customer._id),
    authorName: req.customer.name,
    authorPicture: req.customer.profilePicture,
    type: TYPES.includes(type) ? type : "story",
    topic: TOPICS.includes(topic) ? topic : "general",
    routeTag: clean(routeTag, 80),
    title: t, body: b, images: imgs,
  });
  res.status(201).json(shape(post, viewer(req), true));
};

exports.remove = async (req, res) => {
  const p = await Post.findById(req.params.id);
  if (!p) return res.status(404).json({ error: "not_found" });
  if (p.authorId !== viewer(req) && !isModerator(req.customer)) return res.status(403).json({ error: "forbidden" });
  p.status = "removed";
  await p.save();
  res.json({ removed: true });
};

exports.like = async (req, res) => {
  const me = viewer(req);
  const p = await Post.findById(req.params.id);
  if (!p || p.status !== "visible") return res.status(404).json({ error: "not_found" });
  const i = p.likes.indexOf(me);
  if (i >= 0) p.likes.splice(i, 1);
  else p.likes.push(me);
  await p.save();
  res.json({ likes: p.likes.length, liked: i < 0 });
};

exports.comment = async (req, res) => {
  const text = clean(req.body && req.body.text, 1000);
  if (text.length < 1) return res.status(400).json({ error: "comment_empty" });
  const p = await Post.findById(req.params.id);
  if (!p || p.status !== "visible") return res.status(404).json({ error: "not_found" });
  p.comments.push({
    authorId: viewer(req), authorName: req.customer.name, authorPicture: req.customer.profilePicture, text,
  });
  await p.save();
  const c = p.comments[p.comments.length - 1];
  res.status(201).json({ _id: c._id, authorId: c.authorId, authorName: c.authorName, authorPicture: c.authorPicture, text: c.text, createdAt: c.createdAt, mine: true });
};

exports.deleteComment = async (req, res) => {
  const p = await Post.findById(req.params.id);
  const c = p && p.comments.id(req.params.cid);
  if (!c) return res.status(404).json({ error: "not_found" });
  if (c.authorId !== viewer(req) && !isModerator(req.customer)) return res.status(403).json({ error: "forbidden" });
  c.status = "removed";
  await p.save();
  res.json({ removed: true });
};

function addReport(doc, me, reason) {
  if (doc.reports.some((r) => r.customerId === me)) return "already_reported";
  doc.reports.push({ customerId: me, reason: clean(reason, 300) });
  if (doc.status === "visible" && new Set(doc.reports.map((r) => r.customerId)).size >= HIDE_THRESHOLD) doc.status = "hidden";
  return null;
}

exports.reportPost = async (req, res) => {
  const p = await Post.findById(req.params.id);
  if (!p) return res.status(404).json({ error: "not_found" });
  if (p.authorId === viewer(req)) return res.status(400).json({ error: "cannot_report_own_post" });
  const err = addReport(p, viewer(req), req.body && req.body.reason);
  if (err) return res.status(409).json({ error: err });
  await p.save();
  res.json({ reported: true, hidden: p.status !== "visible" });
};

exports.reportComment = async (req, res) => {
  const p = await Post.findById(req.params.id);
  const c = p && p.comments.id(req.params.cid);
  if (!c) return res.status(404).json({ error: "not_found" });
  if (c.authorId === viewer(req)) return res.status(400).json({ error: "cannot_report_own_comment" });
  const err = addReport(c, viewer(req), req.body && req.body.reason);
  if (err) return res.status(409).json({ error: err });
  await p.save();
  res.json({ reported: true, hidden: c.status !== "visible" });
};

/* ---- profile activity ---- */
exports.activity = async (req, res) => {
  const id = req.params.id;
  const posts = await Post.find({ status: "visible", $or: [{ authorId: id }, { "comments.authorId": id }, { likes: id }] })
    .sort({ createdAt: -1 }).limit(100).lean();
  const mine = posts.filter((p) => p.authorId === id);
  const commented = posts.filter((p) => p.comments.some((c) => c.authorId === id && c.status === "visible"));
  const liked = posts.filter((p) => p.likes.includes(id));
  res.json({
    stats: {
      posts: mine.length,
      comments: commented.reduce((n, p) => n + p.comments.filter((c) => c.authorId === id && c.status === "visible").length, 0),
      likesGiven: liked.length,
      likesReceived: mine.reduce((n, p) => n + p.likes.length, 0),
    },
    posts: mine.map((p) => shape(p, viewer(req))),
    commented: commented.map((p) => ({
      post: shape(p, viewer(req)),
      comments: p.comments.filter((c) => c.authorId === id && c.status === "visible").map((c) => ({ _id: c._id, text: c.text, createdAt: c.createdAt })),
    })),
  });
};

/* ---- moderation ---- */
exports.moderationQueue = async (req, res) => {
  const posts = await Post.find({ $or: [{ status: { $ne: "visible" } }, { "reports.0": { $exists: true } }, { "comments.reports.0": { $exists: true } }] })
    .sort({ updatedAt: -1 }).limit(100).lean();
  res.json(posts.map((p) => ({
    ...shape(p, null, false),
    reports: p.reports,
    reportedComments: p.comments.filter((c) => c.reports.length || c.status !== "visible").map((c) => ({
      _id: c._id, text: c.text, authorName: c.authorName, status: c.status, reports: c.reports,
    })),
  })));
};

exports.moderate = async (req, res) => {
  const { action, commentId } = req.body || {};
  const status = { restore: "visible", hide: "hidden", remove: "removed" }[action];
  if (!status) return res.status(400).json({ error: "invalid_action" });
  const p = await Post.findById(req.params.id);
  if (!p) return res.status(404).json({ error: "not_found" });
  const target = commentId ? p.comments.id(commentId) : p;
  if (!target) return res.status(404).json({ error: "not_found" });
  target.status = status;
  if (action === "restore") target.reports = [];
  await p.save();
  res.json({ ok: true, status });
};
