import { createClient } from '@supabase/supabase-js'

// আপনার Project URL
const supabaseUrl = 'https://icutyqdwrtzvwhduhmwg.supabase.co'

// এখানে Publishable Key বসান (sb_publishable_... দিয়ে শুরু হবে)
const supabaseKey = 'sb_publishable_Xai88aMJQlQ2M7NYZ-3Xow_QtRWHSgt'

export const supabase = createClient(supabaseUrl, supabaseKey)