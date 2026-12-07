// TEST DOUBLE ONLY — never shipped (build.js copies only css/, js/ and *.html).
// Stands in for @supabase/supabase-js so page rendering can be smoke-tested without a backend.
// It does NOT test security; RLS is tested separately in supabase/tests/.
const role = window.__TB_ROLE || "professional";
const now = "2026-11-20T10:00:00Z";
const review = { id: "r1", submission_id: "s1", reviewer_name: "Test Reviewer", score_technical: 4, score_completeness: 3, score_clarity: 3, score_professional: 4, overall: "meets_standard", feedback: "Fixture feedback text for rendering only.", reviewed_at: now };
const sampleAvatar = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";
const DB = {
  profiles: [{ id: "u1", role, full_name: "Test User", organisation: null, avatar_url: sampleAvatar }, { id: "u2", role: "employer", full_name: "Client Partner", organisation: "Tech Co", avatar_url: null }],
  professional_profiles: [{ user_id: "u1", slug: "test-user", display_name: "Test User", headline: "Front-end developer", bio: "Fixture bio.", location: "Nairobi", skills: ["HTML", "CSS"], portfolio_url: "https://example.com", contact_link: "mailto:test@example.com", linkedin_url: "https://linkedin.com/in/test-user", avatar_url: sampleAvatar, availability: "available_now", work_preference: "remote", experience_years: 4, experience: "4 years building responsive web apps.", education: "BSc Computer Science.", languages: ["English", "Swahili"], expected_rate: 25, rate_currency: "USD", rate_period: "hour", is_public: true, updated_at: now }],
  profile_private: [],
  projects: [{ id: "p1", user_id: "u1", title: "Fixture project", description: "A fixture project description for layout testing.", project_url: "https://example.com/p", skills: ["HTML"], is_public: true, created_at: now }],
  submissions: [
    { id: "s1", user_id: "u1", kind: "project", project_id: "p1", status: "reviewed", submitted_at: now, reviews: review, projects: { title: "Fixture project" }, profiles: { full_name: "Test User" }, assessments: null },
    { id: "s2", user_id: "u2", kind: "assessment", assessment_id: "a1", status: "pending", submitted_at: now, response_text: "Fixture answer", share_publicly: false, reviews: null, projects: null, profiles: { full_name: "Other Person" }, assessments: { title: "Fixture assessment", skill_area: "Web development", instructions: "Do the thing." } },
  ],
  reviews: [review],
  performance_ratings: [{ id: "pr1", rater_id: "u2", target_id: "u1", rating: 5, review_title: "Top talent", review_text: "Delivered great frontend code.", created_at: now, profiles: { full_name: "Client Partner", organisation: "Tech Co", role: "employer", avatar_url: null } }],
  assessments: [{ id: "a1", title: "Fixture assessment", skill_area: "Web development", summary: "Summary.", instructions: "Do the thing.", est_hours: 2, is_active: true }],
  evidence_files: [{ id: "f1", project_id: "p1", submission_id: null, file_name: "screenshot.png", size_bytes: 2048, storage_path: "u1/x.png" }],
};
function builder(table) {
  let rows = [...(DB[table] || [])], single = false;
  const api = {
    select: () => api, order: () => api, limit: () => api, or: () => api, insert: () => api, update: () => api, upsert: () => api, delete: () => api,
    eq: (c, v) => { rows = rows.filter((r) => r[c] === v); return api; },
    in: (c, vs) => { rows = rows.filter((r) => vs.includes(r[c])); return api; },
    maybeSingle: () => { single = true; return api; }, single: () => { single = true; return api; },
    then: (res) => res({ data: single ? rows[0] ?? null : rows, error: null }),
  };
  return api;
}
export function createClient() {
  const session = window.__TB_GUEST ? null : { user: { id: "u1", email: "test@example.com" } };
  const recovery = window.__TB_RECOVERY || null;
  return {
    auth: {
      getUser: async () => ({ data: { user: session ? session.user : null } }),
      getSession: async () => ({ data: { session: window.__TB_SESSION_USER ? { user: { id: window.__TB_SESSION_USER } } : session } }),
      onAuthStateChange: (callback) => {
        if (recovery) callback("PASSWORD_RECOVERY", recovery);
        return { data: { subscription: { unsubscribe: () => {} } } };
      },
      setSession: async () => ({ data: { session: recovery }, error: null }),
      updateUser: async ({ password }) => {
        window.__UPDATED_PASSWORD = password;
        return { data: { user: recovery?.user || null }, error: null };
      },
      signOut: async (options = {}) => {
        window.__SIGNOUT_CALLS = [...(window.__SIGNOUT_CALLS || []), options];
        if (window.__SIGNOUT_GLOBAL_ERROR && options.scope !== "local") return { error: { message: "Global sign-out failed" } };
        if (window.__SIGNOUT_LOCAL_ERROR && options.scope === "local") return { error: { message: "Local sign-out failed" } };
        return { error: null };
      },
      signInWithPassword: async () => ({ data: {}, error: { message: "Invalid login credentials" } }),
      signUp: async () => ({ data: { session: null }, error: null }),
    },
    from: builder,
    storage: { from: () => ({ getPublicUrl: (p) => ({ data: { publicUrl: "https://example.com/" + p } }), createSignedUrl: async () => ({ data: { signedUrl: "https://example.com/x" }, error: null }), createSignedUrls: async (paths) => ({ data: (paths || []).map((p) => ({ path: p, signedUrl: "https://example.com/" + p })), error: null }), upload: async () => ({ data: {}, error: null }), remove: async () => ({ data: {}, error: null }) }) },
  };
}
