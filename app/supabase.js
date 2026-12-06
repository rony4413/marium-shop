import { createClient } from '@supabase/supabase-js'

// আপনার সঠিক Project URL
const supabaseUrl = 'https://icutyqdwrtzvwhduhmwg.supabase.co'

// এখানে আপনার Publishable Key বসান (sb_publishable_...)
const supabaseKey = 'sb_publishable_Xai88aMJQlQ2M7NYZ-3Xow_QtRWHSgt'

export const supabase = createClient(supabaseUrl, supabaseKey)