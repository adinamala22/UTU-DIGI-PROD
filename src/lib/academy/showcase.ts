import "server-only";
import { z } from "zod";
import { db } from "../db";

/**
 * Proof + founder content for the academy landing page. Edited in Admin → Academy page.
 * Defaults are the real numbers collected on 11 Dec 2026 (public Instagram/YouTube pages + studio insights).
 */
const example = z.object({
  platform: z.enum(["instagram", "youtube"]),
  id: z.string().min(5).max(40).regex(/^[A-Za-z0-9_-]+$/),
  title: z.string().max(140),
  stat: z.string().max(60).default(""),
});
const DEFAULT_STEPS = ["Topic", "Script", "AI voice", "3D scenes", "QA check", "Publish", "Views"];
export const showcaseSchema = z.object({
  brand: z.object({
    name: z.string().min(1).max(40), tagline: z.string().max(60).default(""), logoUrl: z.string().max(500).default(""),
  }).default({ name: "DDA Studio", tagline: "by Dwarak Diaries", logoUrl: "" }),
  asOf: z.string().max(40),
  hero: z.object({
    eyebrow: z.string().max(80), headline: z.string().max(140), highlight: z.string().max(60), sub: z.string().max(300),
    // optional YouTube trailer in the hero: video id only, click-to-play (no autoplay, keeps the page fast)
    trailerId: z.string().max(20).regex(/^[A-Za-z0-9_-]*$/).default(""),
  }),
  // "The system" strip: the course as one pipeline that ends in views. Empty list = hidden.
  steps: z.array(z.string().trim().min(1).max(30)).max(10).default(DEFAULT_STEPS),
  stats: z.array(z.object({
    value: z.number(), suffix: z.string().max(6).default(""), decimals: z.number().int().min(0).max(2).default(0),
    label: z.string().max(60), note: z.string().max(80).default(""),
    // live source: the number is replaced by the API value when the key is set (see lib/academy/live.ts)
    source: z.enum(["static", "ig_followers", "ig_reel_views", "yt_subscribers", "yt_views", "yt_videos"]).default("static"),
    ref: z.string().max(60).default(""), // ig_followers: username · ig_reel_views: reel code
  })).max(6),
  growth: z.object({
    title: z.string().max(100),
    points: z.array(z.object({ date: z.string().max(20), followers: z.number().int().min(0) })).max(40),
  }),
  wins: z.array(z.object({ big: z.string().max(30), title: z.string().max(80), detail: z.string().max(200), tag: z.string().max(30).default("") })).max(12),
  styles: z.array(z.object({
    key: z.string().max(30), title: z.string().max(60), channel: z.string().max(60), blurb: z.string().max(240),
    format: z.enum(["vertical", "wide"]), examples: z.array(example).max(6),
  })).max(8),
  founder: z.object({
    name: z.string().max(80), role: z.string().max(120), photoUrl: z.string().max(500).default(""),
    bio: z.string().max(1200), highlights: z.array(z.string().max(120)).max(8),
    links: z.array(z.object({ label: z.string().max(40), url: z.string().url().max(300) })).max(6),
  }),
  showTestimonials: z.boolean().default(false),
});
export type Showcase = z.infer<typeof showcaseSchema>;

export const DEFAULT_SHOWCASE: Showcase = {
  brand: { name: "DDA Studio", tagline: "by Dwarak Diaries", logoUrl: "" },
  asOf: "11 Dec 2026",
  hero: {
    eyebrow: "From the creator of @dwarakdiaries",
    headline: "Build a faceless AI channel that",
    highlight: "actually grows",
    sub: "The exact AI studio behind 89K+ Instagram followers and 25M+ views: topics, scripts, AI voice, 3D reels and 2D long videos, step by step.",
    trailerId: "",
  },
  steps: DEFAULT_STEPS,
  stats: [
    { value: 89, suffix: "K+", decimals: 0, label: "Instagram followers", note: "@dwarakdiaries", source: "ig_followers", ref: "dwarakdiaries" },
    { value: 25, suffix: "M+", decimals: 0, label: "views in 20 days", note: "Instagram reels", source: "static", ref: "" },
    { value: 4.8, suffix: "M", decimals: 1, label: "views on one reel", note: "Irumudi reel", source: "ig_reel_views", ref: "DfyQaC3RGTU" },
    { value: 3.25, suffix: "K", decimals: 2, label: "YouTube subscribers", note: "@DwarakDiaries", source: "yt_subscribers", ref: "" },
  ],
  growth: {
    title: "+46K followers in 16 days",
    points: [
      { date: "25 Nov", followers: 42639 },
      { date: "29 Nov", followers: 66300 },
      { date: "5 Dec", followers: 78000 },
      { date: "8 Dec", followers: 80300 },
      { date: "11 Dec", followers: 89000 },
    ],
  },
  wins: [
    { big: "4.8M", title: "Irumudi reel", detail: "One 3D devotional reel. Most-watched reel on the page.", tag: "3D devotional" },
    { big: "+2,086", title: "followers from one reel", detail: "Vavar mosque reel: 1.59M views in its first days and the most follows of the week.", tag: "Shocking fact" },
    { big: "53.5K", title: "shares on Sagam pradakshina", detail: "1.83M views. Shares are what bring followers.", tag: "3D devotional" },
    { big: "+23.7K", title: "followers in 4 days", detail: "42.6K on 25 Nov → 66.3K on 29 Nov.", tag: "Growth" },
    { big: "809K", title: "TTD tickets explainer", detail: "Collab reel with @dwarak.explains (3D explainer style).", tag: "3D explainer" },
    { big: "58%", title: "stayed to watch", detail: "Darshanam YouTube Short: 50.5K views, +149 subscribers from one Short.", tag: "YouTube" },
  ],
  styles: [
    {
      key: "devotional", title: "3D Devotional Reels", channel: "@dwarakdiaries",
      blurb: "Temple rules and rituals explained with 3D temples, deities and characters. The style behind 4.8M-view reels.",
      format: "vertical",
      examples: [
        { platform: "instagram", id: "DfyQaC3RGTU", title: "Irumudi neyyi kobbarikaaya", stat: "4.8M views" },
        { platform: "instagram", id: "DgOjzsZxwln", title: "Haarathi kallaki addukuntaam", stat: "2.8M views" },
        { platform: "instagram", id: "DgSS1Emxuo6", title: "Darshanam avvagaane vellipotunnaaraa?", stat: "2.3M views" },
        { platform: "instagram", id: "DgC98sgRXeu", title: "Shivalayam lo sagam pradakshina", stat: "2.0M views" },
      ],
    },
    {
      key: "explainer", title: "3D Explainer Reels", channel: "@dwarak.explains",
      blurb: "How-it-works science and money explainers: cutaways, maps and one-take 3D camera moves.",
      format: "vertical",
      examples: [
        { platform: "instagram", id: "DgOnss1ymEJ", title: "TTD ticket meeku enduku dhorakadhu?", stat: "809K views" },
        { platform: "instagram", id: "DgTmIBvSXY8", title: "Tirumala lo mee jutthu ekkadiki veltundhi?", stat: "46K likes" },
        { platform: "instagram", id: "DgcnHKkSDig", title: "Toll aagakunda dabbulu ela cut?", stat: "" },
        { platform: "instagram", id: "DgfPYt7xJyc", title: "Tomato ₹40 aithe raithuki entha?", stat: "" },
      ],
    },
    {
      key: "fact", title: "3D Shocking-Fact Reels", channel: "@dwarakdiaries",
      blurb: "Real-world twists that make people share. Brought the most followers per view.",
      format: "vertical",
      examples: [
        { platform: "instagram", id: "Dfj_WuhRh75", title: "Karthika masam lo non-veg", stat: "2.3M views" },
        { platform: "instagram", id: "DgFcBYWRtp_", title: "Ayyappa swamulu masjid ki enduku?", stat: "1.9M views" },
        { platform: "instagram", id: "DfpApaCxbtb", title: "Puttalo paalu poyyocha?", stat: "1.7M views" },
      ],
    },
    {
      key: "longform", title: "2D Long-form YouTube", channel: "@DwarakDiaries",
      blurb: "8–10 minute 2D folk-art and motion-graphics films for watch hours and the YouTube Partner Program.",
      format: "wide",
      examples: [
        { platform: "youtube", id: "26NN_9BWY1s", title: "Arunachalam Konde Shivudu! Tiruvannamalai Secrets", stat: "10:14" },
        { platform: "youtube", id: "XzR5_Btq128", title: "Samudram Aagipoye Gudi! Tiruchendur Murugan Rahasyam", stat: "8:57" },
        { platform: "youtube", id: "EObM1IdismU", title: "Padmanabhaswamy Vault B Secret", stat: "7:07" },
      ],
    },
  ],
  founder: {
    name: "Adithya",
    role: "Founder, Dwarak Diaries · Full-stack developer",
    photoUrl: "",
    bio: "I'm a full-stack developer who loves building with AI. Instead of filming myself, I built my own AI content studio: topic research, script checks, AI voice, a 3D reel engine, 2D long-form videos and a publishing system. That studio grew @dwarakdiaries to 89K+ followers in weeks. In this course I show you the same system, step by step, so you can build your own channel without showing your face.",
    highlights: [
      "Built the Dwarak Diaries AI studio end to end",
      "Full-stack developer (web apps, automation, AI pipelines)",
      "89K+ Instagram followers · 25M+ views in 20 days",
      "3D reels + 2D long-form YouTube, all made with AI",
    ],
    links: [
      { label: "Instagram", url: "https://www.instagram.com/dwarakdiaries/" },
      { label: "YouTube", url: "https://www.youtube.com/@DwarakDiaries" },
      { label: "Dwarak Explains", url: "https://www.instagram.com/dwarak.explains/" },
    ],
  },
  showTestimonials: false,
};

export const SHOWCASE_KEY = "academy.showcase";

export async function getShowcase(): Promise<Showcase> {
  const row = await db.setting.findUnique({ where: { key: SHOWCASE_KEY } }).catch(() => null);
  if (!row) return DEFAULT_SHOWCASE;
  const p = showcaseSchema.safeParse(row.value);
  return p.success ? p.data : DEFAULT_SHOWCASE;
}
