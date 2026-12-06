import { createClient } from '@supabase/supabase-js'

// আপনার সঠিক Project URL
const supabaseUrl = 'https://icutyqdwrtzvwhduhmwg.supabase.co'

// এখানে আপনার Publishable Key বসান (sb_publishable_...)
const supabaseKey = 'YOUR_PUBLISHABLE_KEY'

export const supabase = createClient(supabaseUrl, supabaseKey)