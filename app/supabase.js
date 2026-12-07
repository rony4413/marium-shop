import { createClient } from '@supabase/supabase-js'

// আপনার সঠিক Project URL (এখানে প্রথম অক্ষরটি ছোট হাতের i)
const supabaseUrl = 'https://lcutyqdwrtzvwhduhmwg.supabase.co'

// আপনার Publishable Key
const supabaseKey = 'sb_publishable_Xai88aMJQlQ2M7NYZ-3Xow_QtRWHSgt'

export const supabase = createClient(supabaseUrl, supabaseKey)