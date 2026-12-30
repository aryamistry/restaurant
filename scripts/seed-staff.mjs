import fs from "node:fs";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";

function loadEnvLocal() {
  const envPath = path.join(process.cwd(), ".env.local");
  if (!fs.existsSync(envPath)) return;
  const content = fs.readFileSync(envPath, "utf8");
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eq = line.indexOf("=");
    if (eq === -1) continue;
    const key = line.slice(0, eq).trim();
    const val = line.slice(eq + 1).trim();
    if (!process.env[key]) {
      process.env[key] = val;
    }
  }
}

loadEnvLocal();

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!url || !serviceKey) {
  console.error("Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env.local");
  process.exit(1);
}

const accounts = [
  {
    name: process.env.SEED_ADMIN_NAME || "Demo Admin",
    email: process.env.SEED_ADMIN_EMAIL,
    password: process.env.SEED_ADMIN_PASSWORD,
    role: "admin",
  },
  {
    name: process.env.SEED_WAITER_NAME || "Demo Waiter",
    email: process.env.SEED_WAITER_EMAIL,
    password: process.env.SEED_WAITER_PASSWORD,
    role: "waiter",
  },
  {
    name: process.env.SEED_KITCHEN_NAME || "Demo Kitchen",
    email: process.env.SEED_KITCHEN_EMAIL,
    password: process.env.SEED_KITCHEN_PASSWORD,
    role: "kitchen",
  },
];

for (const acc of accounts) {
  if (!acc.email || !acc.password) {
    console.error(`Missing email or password env var for role: ${acc.role}`);
    process.exit(1);
  }
}

const supabase = createClient(url, serviceKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

async function upsertStaffUser({ name, email, password, role }) {
  const { data: listData, error: listErr } = await supabase.auth.admin.listUsers({
    page: 1,
    perPage: 1000,
  });
  if (listErr) throw listErr;

  let user = listData.users.find((u) => u.email?.toLowerCase() === email.toLowerCase());

  if (!user) {
    const { data, error } = await supabase.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
    });
    if (error) throw error;
    user = data.user;
    console.log(`Created auth user for ${role}: ${email}`);
  } else {
    const { error } = await supabase.auth.admin.updateUserById(user.id, { password });
    if (error) throw error;
    console.log(`Updated password for existing ${role} user: ${email}`);
  }

  const { error: profileErr } = await supabase
    .from("staff_profiles")
    .upsert({ user_id: user.id, name, role }, { onConflict: "user_id" });

  if (profileErr) throw profileErr;
  console.log(`Upserted staff_profile (${role}): ${name}`);
}

try {
  for (const acc of accounts) {
    await upsertStaffUser(acc);
  }
  console.log("Staff seeding complete.");
} catch (err) {
  console.error("Failed to seed staff:", err);
  process.exit(1);
}
