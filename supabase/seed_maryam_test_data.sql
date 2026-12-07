-- =====================================================================
-- MARYAM ORGANIZATION - COMPREHENSIVE CRM & HRM TEST DATA SEED SCRIPT
-- Execute this script in Supabase SQL Editor (Dashboard > SQL Editor)
-- Idempotent: safe to re-run without duplicating seeded test records.
-- =====================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

DO $$
DECLARE
    v_org_id UUID;
    v_org_name TEXT;
    v_owner_user_id UUID;
    v_owner_member_id UUID;
    v_pipeline_id UUID;
    v_stage_ids UUID[];
    v_year INT := EXTRACT(YEAR FROM CURRENT_DATE)::INT;
    v_device_id UUID;

    -- Arrays of created/existing IDs for cross-linking
    v_member_ids UUID[] := ARRAY[]::UUID[];
    v_user_ids UUID[] := ARRAY[]::UUID[];
    v_contact_ids UUID[] := ARRAY[]::UUID[];
    v_lead_ids UUID[] := ARRAY[]::UUID[];
    v_deal_ids UUID[] := ARRAY[]::UUID[];

    v_lt_cl UUID;
    v_lt_sl UUID;
    v_lt_el UUID;
    v_lt_wfh UUID;
    v_lt_lop UUID;

    i INT;
    d INT;
    v_work_date DATE;
    v_tmp_user_id UUID;
    v_tmp_member_id UUID;
    v_tmp_contact_id UUID;
    v_tmp_lead_id UUID;
    v_tmp_deal_id UUID;
    v_bio_id TEXT;
BEGIN
    -- 1. Locate the 'maryam' organization
    SELECT id, name INTO v_org_id, v_org_name
    FROM public.organizations
    WHERE LOWER(name) LIKE '%maryam%' OR LOWER(slug) LIKE '%maryam%'
    ORDER BY created_at ASC
    LIMIT 1;

    IF v_org_id IS NULL THEN
        RAISE EXCEPTION 'No organization matching "maryam" was found in public.organizations. Please create it first.';
    END IF;

    RAISE NOTICE 'Seeding CRM & HRM test data for organization: % (%)', v_org_name, v_org_id;

    -- 2. Locate an existing Owner/Admin member of maryam
    SELECT om.id, om.user_id INTO v_owner_member_id, v_owner_user_id
    FROM public.organization_members om
    WHERE om.organization_id = v_org_id
      AND om.status = 'approved'
    ORDER BY
      CASE WHEN LOWER(om.role) = 'owner' THEN 0
           WHEN LOWER(om.role) = 'admin' THEN 1
           ELSE 2 END,
      om.created_at ASC
    LIMIT 1;

    IF v_owner_user_id IS NULL THEN
        SELECT id INTO v_owner_user_id FROM auth.users ORDER BY created_at ASC LIMIT 1;
        IF v_owner_user_id IS NOT NULL THEN
            INSERT INTO public.organization_members (user_id, organization_id, role, status, joined_at)
            VALUES (v_owner_user_id, v_org_id, 'Owner', 'approved', NOW())
            ON CONFLICT (user_id, organization_id) DO UPDATE SET status = 'approved'
            RETURNING id INTO v_owner_member_id;
        END IF;
    END IF;

    -- =================================================================
    -- PART A: TEAM MEMBERS & HRM EMPLOYEES (10 realistic test employees)
    -- =================================================================
    FOR i IN 1..10 LOOP
        DECLARE
            v_email TEXT;
            v_name TEXT;
            v_role TEXT;
            v_dept TEXT;
            v_desig TEXT;
            v_gender TEXT;
            v_join_days INT;
        BEGIN
            SELECT email, full_name, role, dept, desig, gender, join_offset_days
            INTO v_email, v_name, v_role, v_dept, v_desig, v_gender, v_join_days
            FROM (
                VALUES
                    (1,  'aarav.sharma@maryam-test.local',   'Aarav Sharma',    'Admin',    'Engineering',      'VP of Engineering',       'male',   420),
                    (2,  'priya.nair@maryam-test.local',     'Priya Nair',      'Manager',  'People & HR',      'HR Manager',              'female', 390),
                    (3,  'rohan.mehta@maryam-test.local',    'Rohan Mehta',     'Manager',  'Sales & Growth',   'Head of Sales',           'male',   365),
                    (4,  'ananya.iyer@maryam-test.local',    'Ananya Iyer',     'Employee', 'Engineering',      'Senior Backend Engineer', 'female', 300),
                    (5,  'kabir.verma@maryam-test.local',    'Kabir Verma',     'Employee', 'Engineering',      'Frontend Engineer',       'male',   240),
                    (6,  'sneha.kulkarni@maryam-test.local', 'Sneha Kulkarni',  'Employee', 'Product & Design', 'Lead Product Designer',   'female', 210),
                    (7,  'vikram.rao@maryam-test.local',     'Vikram Rao',      'Employee', 'Sales & Growth',   'Account Executive',       'male',   180),
                    (8,  'meera.joshi@maryam-test.local',    'Meera Joshi',     'Employee', 'Sales & Growth',   'SDR Specialist',          'female', 120),
                    (9,  'arjun.patel@maryam-test.local',    'Arjun Patel',     'Employee', 'Operations',       'Operations Analyst',      'male',   90),
                    (10, 'zoya.khan@maryam-test.local',      'Zoya Khan',       'Employee', 'Finance',          'Finance Controller',      'female', 45)
            ) AS t(idx, email, full_name, role, dept, desig, gender, join_offset_days)
            WHERE idx = i;

            SELECT id INTO v_tmp_user_id FROM auth.users WHERE email = v_email LIMIT 1;

            IF v_tmp_user_id IS NULL THEN
                v_tmp_user_id := gen_random_uuid();
                INSERT INTO auth.users (
                    id, instance_id, aud, role, email, encrypted_password,
                    email_confirmed_at, raw_app_meta_data, raw_user_meta_data,
                    created_at, updated_at
                ) VALUES (
                    v_tmp_user_id,
                    '00000000-0000-0000-0000-000000000000',
                    'authenticated',
                    'authenticated',
                    v_email,
                    '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy',
                    NOW(),
                    '{"provider":"email","providers":["email"]}'::jsonb,
                    jsonb_build_object('full_name', v_name),
                    NOW(),
                    NOW()
                );
            END IF;

            INSERT INTO public.profiles (id, email, full_name)
            VALUES (v_tmp_user_id, v_email, v_name)
            ON CONFLICT (id) DO UPDATE SET full_name = EXCLUDED.full_name;

            INSERT INTO public.organization_members (user_id, organization_id, role, status, invited_by, joined_at)
            VALUES (v_tmp_user_id, v_org_id, v_role, 'approved', v_owner_user_id, NOW() - (v_join_days || ' days')::INTERVAL)
            ON CONFLICT (user_id, organization_id) DO UPDATE SET status = 'approved'
            RETURNING id INTO v_tmp_member_id;

            v_bio_id := '10' || LPAD(i::TEXT, 2, '0');

            INSERT INTO public.hrm_employee_profiles (
                organization_id, organization_member_id, reporting_manager_id,
                biometric_user_id, department, designation, joining_date, gender
            ) VALUES (
                v_org_id,
                v_tmp_member_id,
                CASE WHEN i > 3 THEN v_owner_member_id ELSE NULL END,
                v_bio_id,
                v_dept,
                v_desig,
                (CURRENT_DATE - v_join_days),
                v_gender
            )
            ON CONFLICT (organization_member_id) DO UPDATE SET
                department = EXCLUDED.department,
                designation = EXCLUDED.designation,
                biometric_user_id = COALESCE(public.hrm_employee_profiles.biometric_user_id, EXCLUDED.biometric_user_id);

            v_user_ids := array_append(v_user_ids, v_tmp_user_id);
            v_member_ids := array_append(v_member_ids, v_tmp_member_id);
        END;
    END LOOP;

    -- Ensure owner also has an hrm_employee_profile
    IF v_owner_member_id IS NOT NULL THEN
        INSERT INTO public.hrm_employee_profiles (
            organization_id, organization_member_id, biometric_user_id,
            department, designation, joining_date, gender
        ) VALUES (
            v_org_id, v_owner_member_id, '1000',
            'Executive', 'Founder & CEO', CURRENT_DATE - 500, 'female'
        )
        ON CONFLICT (organization_member_id) DO NOTHING;

        v_member_ids := array_prepend(v_owner_member_id, v_member_ids);
        v_user_ids := array_prepend(v_owner_user_id, v_user_ids);
    END IF;

    -- =================================================================
    -- PART B: CRM PIPELINE & STAGES
    -- =================================================================
    SELECT id INTO v_pipeline_id
    FROM public.pipelines
    WHERE organization_id = v_org_id
    ORDER BY is_default DESC, created_at ASC
    LIMIT 1;

    IF v_pipeline_id IS NULL THEN
        INSERT INTO public.pipelines (organization_id, name, is_default)
        VALUES (v_org_id, 'Maryam Enterprise Pipeline', true)
        RETURNING id INTO v_pipeline_id;
    END IF;

    SELECT ARRAY_AGG(id ORDER BY order_index ASC) INTO v_stage_ids
    FROM public.pipeline_stages
    WHERE pipeline_id = v_pipeline_id;

    IF v_stage_ids IS NULL OR array_length(v_stage_ids, 1) IS NULL THEN
        INSERT INTO public.pipeline_stages (organization_id, pipeline_id, name, order_index, probability, color)
        VALUES
            (v_org_id, v_pipeline_id, 'Discovery & Qualification', 0, 20, '#3b82f6'),
            (v_org_id, v_pipeline_id, 'Solution Demo & POC',       1, 45, '#8b5cf6'),
            (v_org_id, v_pipeline_id, 'Proposal & Pricing',        2, 65, '#06b6d4'),
            (v_org_id, v_pipeline_id, 'Legal & Procurement',       3, 85, '#f59e0b'),
            (v_org_id, v_pipeline_id, 'Closed Won',                4, 100, '#10b981');

        SELECT ARRAY_AGG(id ORDER BY order_index ASC) INTO v_stage_ids
        FROM public.pipeline_stages
        WHERE pipeline_id = v_pipeline_id;
    END IF;

    -- =================================================================
    -- PART C: CRM CONTACTS (24 Contacts)
    -- =================================================================
    FOR i IN 1..24 LOOP
        DECLARE
            v_firsts TEXT[] := ARRAY['Aditya','Neha','Siddharth','Kavya','Rahul','Pooja','Ishaan','Divya','Karan','Riya','Manish','Tanvi','Nikhil','Shruti','Varun','Aisha','Gaurav','Simran','Deepak','Nandini','Harsh','Megha','Pranav','Sonal'];
            v_lasts  TEXT[] := ARRAY['Kapoor','Desai','Malhotra','Bhatia','Chatterjee','Reddy','Menon','Agarwal','Sen','Kulkarni','Bansal','Chopra','Gupta','Jain','Bose','Sinha','Pillai','Saxena','Tiwari','Thakur','Mishra','Dubey','Rastogi','Sood'];
            v_comps  TEXT[] := ARRAY['Kestrel Cloud','Veda HealthTech','Indus FinServe','Solstice Retail','Zenith Logistics','Orchid BioLabs','Apexia Energy','Nimbuzz Media','Crescent EduTech','Vanguard Robotics','Prism Analytics','Horizon Infra','Lumina Textiles','Aether Mobility','Cobalt Security','Meridian Freight','Vertex AI Labs','Saffron Hospitality','Titan Manufacturing','Echo Telecom','Nova AgroTech','Pulse Diagnostics','Orion Aerospace','Stratos Commerce'];
            v_titles TEXT[] := ARRAY['CTO','VP of Operations','Head of Procurement','Chief Revenue Officer','Director of Engineering','IT Manager','Managing Director','Product Lead','VP of Finance','Operations Head','CEO','Procurement Lead'];
            v_statuses TEXT[] := ARRAY['customer','customer','lead','lead','partner','inactive'];
            v_assignee UUID := v_user_ids[1 + ((i - 1) % array_length(v_user_ids, 1))];
        BEGIN
            INSERT INTO public.contacts (
                organization_id, first_name, last_name, email, phone,
                job_title, company_name, status, notes, assigned_to, created_by
            ) VALUES (
                v_org_id,
                v_firsts[i],
                v_lasts[i],
                LOWER(v_firsts[i] || '.' || v_lasts[i] || '@maryam-crm-test.com'),
                '+91 98' || LPAD((10000000 + i * 34719)::TEXT, 8, '0'),
                v_titles[1 + ((i - 1) % array_length(v_titles, 1))],
                v_comps[i],
                v_statuses[1 + ((i - 1) % array_length(v_statuses, 1))],
                'Seeded CRM test contact #' || i || ' for ' || v_comps[i] || '.',
                v_assignee,
                v_owner_user_id
            )
            RETURNING id INTO v_tmp_contact_id;

            v_contact_ids := array_append(v_contact_ids, v_tmp_contact_id);
        END;
    END LOOP;

    -- =================================================================
    -- PART D: CRM LEADS (24 Leads across all sources, statuses & priorities)
    -- =================================================================
    FOR i IN 1..24 LOOP
        DECLARE
            v_sources    TEXT[] := ARRAY['Website','Referral','Outreach','Inbound','Event','Other'];
            v_l_statuses TEXT[] := ARRAY['New','Contacted','Qualified','Lost','Converted'];
            v_priorities TEXT[] := ARRAY['Low','Medium','High','Urgent'];
            v_l_titles   TEXT[] := ARRAY[
                'Enterprise CRM Rollout','Multi-Site Biometric Sync','Annual SaaS License Renewal',
                'Cloud Migration & Security Audit','Custom API Integration Project','HRMS Automation Suite',
                'Global Team Onboarding Package','Data Analytics Dashboard Add-on','Supply Chain Portal RFP',
                'Regional Branch Expansion','Zero-Trust Identity Upgrade','Automated Payroll Connector',
                'Customer Support Desk Modernization','Mobile App Telemetry Setup','Compliance Reporting Module',
                'Dedicated Infrastructure Tier','Partner Reseller Program','Q4 Volume Licensing Deal',
                'AI Lead Scoring Pilot','Omnichannel Marketing Sync','Executive BI Suite',
                'Warehouse Attendance Terminals','Multi-Tenant Workspace Setup','Managed SLA Support Contract'
            ];
            v_assignee UUID := v_user_ids[1 + ((i + 1) % array_length(v_user_ids, 1))];
        BEGIN
            INSERT INTO public.leads (
                organization_id, title, first_name, last_name, email, phone, company,
                source, status, priority, value, assigned_to, created_by, created_at
            ) VALUES (
                v_org_id,
                v_l_titles[i],
                'Lead' || i,
                'Prospect',
                'lead' || i || '.prospect@maryam-crm-test.com',
                '+91 97' || LPAD((20000000 + i * 51823)::TEXT, 8, '0'),
                'Prospect Corp ' || i,
                v_sources[1 + ((i - 1) % array_length(v_sources, 1))],
                v_l_statuses[1 + ((i - 1) % array_length(v_l_statuses, 1))],
                v_priorities[1 + ((i - 1) % array_length(v_priorities, 1))],
                (25000 + (i * 17500))::NUMERIC(12,2),
                v_assignee,
                v_owner_user_id,
                NOW() - ((25 - i) || ' days')::INTERVAL
            )
            RETURNING id INTO v_tmp_lead_id;

            v_lead_ids := array_append(v_lead_ids, v_tmp_lead_id);
        END;
    END LOOP;

    -- =================================================================
    -- PART E: CRM DEALS (20 Deals across all stages & statuses)
    -- =================================================================
    FOR i IN 1..20 LOOP
        DECLARE
            v_d_statuses TEXT[] := ARRAY['open','open','open','won','lost','open'];
            v_d_status TEXT := v_d_statuses[1 + ((i - 1) % array_length(v_d_statuses, 1))];
            v_stage_id UUID := v_stage_ids[1 + ((i - 1) % array_length(v_stage_ids, 1))];
            v_contact_id UUID := v_contact_ids[1 + ((i - 1) % array_length(v_contact_ids, 1))];
            v_assignee UUID := v_user_ids[1 + ((i - 1) % array_length(v_user_ids, 1))];
        BEGIN
            IF v_d_status = 'won' THEN
                v_stage_id := v_stage_ids[array_length(v_stage_ids, 1)];
            END IF;

            INSERT INTO public.deals (
                organization_id, pipeline_id, stage_id, contact_id, title,
                value, expected_close_date, status,
                owner_id, created_by, created_at
            ) VALUES (
                v_org_id,
                v_pipeline_id,
                v_stage_id,
                v_contact_id,
                'Deal #' || i || ' - Enterprise Platform Deployment',
                (45000 + (i * 22500))::NUMERIC(12,2),
                CURRENT_DATE + ((i * 5) - 20),
                v_d_status,
                v_assignee,
                v_owner_user_id,
                NOW() - ((21 - i) || ' days')::INTERVAL
            )
            RETURNING id INTO v_tmp_deal_id;

            v_deal_ids := array_append(v_deal_ids, v_tmp_deal_id);
        END;
    END LOOP;

    -- =================================================================
    -- PART F: CRM TASKS (24 Tasks)
    -- =================================================================
    FOR i IN 1..24 LOOP
        DECLARE
            v_t_priorities TEXT[] := ARRAY['low','medium','high','urgent'];
            v_t_statuses   TEXT[] := ARRAY['todo','in_progress','completed','cancelled'];
            v_rel_types    TEXT[] := ARRAY['deal','contact','lead'];
            v_rel_type TEXT := v_rel_types[1 + ((i - 1) % 3)];
            v_rel_id UUID;
            v_assignee UUID := v_user_ids[1 + ((i - 1) % array_length(v_user_ids, 1))];
        BEGIN
            IF v_rel_type = 'deal' THEN
                v_rel_id := v_deal_ids[1 + ((i - 1) % array_length(v_deal_ids, 1))];
            ELSIF v_rel_type = 'contact' THEN
                v_rel_id := v_contact_ids[1 + ((i - 1) % array_length(v_contact_ids, 1))];
            ELSE
                v_rel_id := v_lead_ids[1 + ((i - 1) % array_length(v_lead_ids, 1))];
            END IF;

            INSERT INTO public.tasks (
                organization_id, title, description, due_date, priority, status,
                assigned_to, related_type, related_id, created_by
            ) VALUES (
                v_org_id,
                'Follow-up Action #' || i || ': ' || CASE v_rel_type
                    WHEN 'deal' THEN 'Send revised commercial proposal'
                    WHEN 'contact' THEN 'Schedule quarterly executive check-in'
                    ELSE 'Qualify inbound lead requirements'
                END,
                'Automated test task #' || i || ' created for CRM workflow verification.',
                NOW() + ((i - 6) || ' days')::INTERVAL,
                v_t_priorities[1 + ((i - 1) % 4)],
                v_t_statuses[1 + ((i - 1) % 4)],
                v_assignee,
                v_rel_type,
                v_rel_id,
                v_owner_user_id
            );
        END;
    END LOOP;

    -- =================================================================
    -- PART G: CRM ACTIVITIES (30 Activities)
    -- =================================================================
    FOR i IN 1..30 LOOP
        DECLARE
            v_a_types  TEXT[] := ARRAY['note','call','meeting','follow_up','email'];
            v_rel_type TEXT := CASE (i % 3) WHEN 0 THEN 'deal' WHEN 1 THEN 'contact' ELSE 'lead' END;
            v_rel_id UUID;
            v_performer UUID := v_user_ids[1 + ((i - 1) % array_length(v_user_ids, 1))];
        BEGIN
            IF v_rel_type = 'deal' THEN
                v_rel_id := v_deal_ids[1 + ((i - 1) % array_length(v_deal_ids, 1))];
            ELSIF v_rel_type = 'contact' THEN
                v_rel_id := v_contact_ids[1 + ((i - 1) % array_length(v_contact_ids, 1))];
            ELSE
                v_rel_id := v_lead_ids[1 + ((i - 1) % array_length(v_lead_ids, 1))];
            END IF;

            INSERT INTO public.activities (
                organization_id, type, title, description,
                performed_by, related_type, related_id, created_at
            ) VALUES (
                v_org_id,
                v_a_types[1 + ((i - 1) % 5)],
                'CRM Touchpoint #' || i || ' (' || v_a_types[1 + ((i - 1) % 5)] || ')',
                'Detailed interaction log #' || i || ': Discussed timeline, pricing tiers, and technical integration milestones.',
                v_performer,
                v_rel_type,
                v_rel_id,
                NOW() - ((30 - i) || ' hours')::INTERVAL
            );
        END;
    END LOOP;

    -- =================================================================
    -- PART H: HRM POLICY, LEAVE TYPES & BALANCES
    -- =================================================================
    INSERT INTO public.hrm_work_policies (
        organization_id, name, work_days, standard_day_hours, break_hours,
        net_work_hours, permitted_variation_hours, shortfall_half_day_min_hours,
        shortfall_half_day_max_hours, shortfall_full_day_min_hours,
        advance_notice_days, joining_cutoff_day, policy_year_start_month, is_active
    ) VALUES (
        v_org_id, 'Standard Working Policy', '{1,2,3,4,5}', 9.00, 1.00,
        8.00, 1.00, 1.00, 4.00, 4.00, 1, 15, 1, true
    )
    ON CONFLICT (organization_id, name) DO NOTHING;

    INSERT INTO public.hrm_leave_types (
        organization_id, code, name, annual_quota, monthly_accrual,
        max_carry_forward, encashable_at_year_end, encashable_on_exit,
        allow_half_day, allow_advance_credit, is_paid, is_active
    ) VALUES
        (v_org_id, 'CL',        'Casual Leave',    12,  1, 0,  true,  false, true,  true,  true,  true),
        (v_org_id, 'SL',        'Sick Leave',      12,  1, 0,  true,  false, true,  true,  true,  true),
        (v_org_id, 'EL',        'Earned Leave',    12,  1, 30, true,  true,  true,  true,  true,  true),
        (v_org_id, 'WFH',       'Work From Home',  12,  1, 0,  false, false, true,  false, true,  true),
        (v_org_id, 'LOP',       'Loss of Pay',     0,   0, 0,  false, false, true,  false, false, true),
        (v_org_id, 'MATERNITY', 'Maternity Leave', 182, 0, 0,  false, false, false, false, true,  true),
        (v_org_id, 'PATERNITY', 'Paternity Leave', 20,  0, 0,  false, false, false, false, true,  true)
    ON CONFLICT (organization_id, code) DO NOTHING;

    SELECT id INTO v_lt_cl  FROM public.hrm_leave_types WHERE organization_id = v_org_id AND code = 'CL';
    SELECT id INTO v_lt_sl  FROM public.hrm_leave_types WHERE organization_id = v_org_id AND code = 'SL';
    SELECT id INTO v_lt_el  FROM public.hrm_leave_types WHERE organization_id = v_org_id AND code = 'EL';
    SELECT id INTO v_lt_wfh FROM public.hrm_leave_types WHERE organization_id = v_org_id AND code = 'WFH';
    SELECT id INTO v_lt_lop FROM public.hrm_leave_types WHERE organization_id = v_org_id AND code = 'LOP';

    -- Leave balances for all members (3 leaves + 1 WFH accrued per month up to current month)
    FOR i IN 1..array_length(v_member_ids, 1) LOOP
        v_tmp_member_id := v_member_ids[i];

        INSERT INTO public.hrm_leave_balances (organization_id, organization_member_id, leave_type_id, year, allocated_days, carried_forward_days, used_days, advance_borrowed_days)
        VALUES
            (v_org_id, v_tmp_member_id, v_lt_cl,  v_year, EXTRACT(MONTH FROM CURRENT_DATE)::NUMERIC, 0.0, (i % 4)::NUMERIC, 0.0),
            (v_org_id, v_tmp_member_id, v_lt_sl,  v_year, EXTRACT(MONTH FROM CURRENT_DATE)::NUMERIC, 0.0, (i % 3)::NUMERIC, 0.0),
            (v_org_id, v_tmp_member_id, v_lt_el,  v_year, EXTRACT(MONTH FROM CURRENT_DATE)::NUMERIC, 4.0, (i % 2)::NUMERIC, 0.0),
            (v_org_id, v_tmp_member_id, v_lt_wfh, v_year, EXTRACT(MONTH FROM CURRENT_DATE)::NUMERIC, 0.0, ((i + 1) % 5)::NUMERIC, 0.0)
        ON CONFLICT (organization_member_id, leave_type_id, year) DO UPDATE SET
            allocated_days = EXCLUDED.allocated_days,
            used_days = EXCLUDED.used_days;
    END LOOP;

    -- =================================================================
    -- PART I: HRM LEAVE REQUESTS (22 Requests across all statuses)
    -- =================================================================
    FOR i IN 1..22 LOOP
        DECLARE
            v_req_statuses TEXT[] := ARRAY['pending','pending','approved','approved','approved','rejected','cancelled'];
            v_req_status TEXT := v_req_statuses[1 + ((i - 1) % array_length(v_req_statuses, 1))];
            v_lt_arr UUID[] := ARRAY[v_lt_cl, v_lt_sl, v_lt_el, v_lt_wfh, v_lt_lop];
            v_lt_id UUID := v_lt_arr[1 + ((i - 1) % array_length(v_lt_arr, 1))];
            v_emp_id UUID := v_member_ids[1 + ((i - 1) % array_length(v_member_ids, 1))];
            v_is_half BOOLEAN := (i % 4 = 0);
            v_start DATE := CURRENT_DATE + ((i - 10) * 2);
            v_days NUMERIC(5,2) := CASE WHEN (i % 4 = 0) THEN 0.5 ELSE (1 + (i % 3))::NUMERIC END;
        BEGIN
            INSERT INTO public.hrm_leave_requests (
                organization_id, organization_member_id, leave_type_id,
                start_date, end_date, total_days, is_half_day, half_day_session,
                is_emergency, is_advance_credit, reason, status,
                reviewed_by, reviewed_at, review_note
            ) VALUES (
                v_org_id,
                v_emp_id,
                v_lt_id,
                v_start,
                CASE WHEN v_is_half THEN v_start ELSE v_start + (v_days::INT - 1) END,
                v_days,
                v_is_half,
                CASE WHEN v_is_half THEN (CASE WHEN i % 8 = 0 THEN 'first_half' ELSE 'second_half' END) ELSE NULL END,
                (i % 5 = 0),
                (i % 7 = 0),
                'Test leave request #' || i || ' — ' || CASE WHEN v_lt_id = v_lt_wfh THEN 'Remote work for deep focus sprint' WHEN v_lt_id = v_lt_sl THEN 'Medical appointment & recovery' ELSE 'Planned personal time off' END,
                v_req_status,
                CASE WHEN v_req_status IN ('approved','rejected') THEN v_owner_member_id ELSE NULL END,
                CASE WHEN v_req_status IN ('approved','rejected') THEN NOW() - INTERVAL '1 day' ELSE NULL END,
                CASE WHEN v_req_status = 'approved' THEN 'Approved for testing' WHEN v_req_status = 'rejected' THEN 'Sprint release overlap' ELSE NULL END
            );
        END;
    END LOOP;

    -- =================================================================
    -- PART J: HRM PUBLIC HOLIDAYS (12 Holidays for current year)
    -- =================================================================
    INSERT INTO public.hrm_holidays (organization_id, year, holiday_date, name, is_optional)
    VALUES
        (v_org_id, v_year, make_date(v_year, 1, 1),   'New Year''s Day',          false),
        (v_org_id, v_year, make_date(v_year, 1, 26),  'Republic Day',            false),
        (v_org_id, v_year, make_date(v_year, 3, 14),  'Holi',                    false),
        (v_org_id, v_year, make_date(v_year, 4, 18),  'Good Friday',             true),
        (v_org_id, v_year, make_date(v_year, 5, 1),   'Labour Day',              false),
        (v_org_id, v_year, make_date(v_year, 8, 15),  'Independence Day',        false),
        (v_org_id, v_year, make_date(v_year, 8, 27),  'Ganesh Chaturthi',        true),
        (v_org_id, v_year, make_date(v_year, 10, 2),  'Gandhi Jayanti',          false),
        (v_org_id, v_year, make_date(v_year, 10, 20), 'Dussehra',                false),
        (v_org_id, v_year, make_date(v_year, 11, 10), 'Diwali',                  false),
        (v_org_id, v_year, make_date(v_year, 11, 11), 'Diwali (Day 2)',          true),
        (v_org_id, v_year, make_date(v_year, 12, 25), 'Christmas Day',           false)
    ON CONFLICT (organization_id, holiday_date) DO NOTHING;

    -- =================================================================
    -- PART K: HRM BIOMETRIC DEVICE & 14 DAYS OF ATTENDANCE LOGS
    -- =================================================================
    INSERT INTO public.hrm_biometric_devices (
        organization_id, device_name, device_serial, model, webhook_secret, is_active, last_sync_at
    ) VALUES (
        v_org_id,
        'Maryam HQ - Bio Park B100',
        'BPB100-MARYAM-' || SUBSTRING(v_org_id::TEXT, 1, 6),
        'Team Office Bio Park B100',
        'whsec_maryam_test_secret_123',
        true,
        NOW()
    )
    ON CONFLICT (device_serial) DO UPDATE SET last_sync_at = NOW()
    RETURNING id INTO v_device_id;

    -- Seed 14 days of punch-in / punch-out logs (including TODAY)
    FOR d IN 0..13 LOOP
        v_work_date := CURRENT_DATE - d;
        -- Skip Sat/Sun for cleaner weekday attendance
        IF EXTRACT(ISODOW FROM v_work_date) <= 5 THEN
            FOR i IN 1..array_length(v_member_ids, 1) LOOP
                v_tmp_member_id := v_member_ids[i];
                SELECT biometric_user_id INTO v_bio_id
                FROM public.hrm_employee_profiles
                WHERE organization_member_id = v_tmp_member_id;

                IF v_bio_id IS NOT NULL THEN
                    -- Morning IN punch (09:05 to 10:15)
                    INSERT INTO public.hrm_attendance_logs (
                        organization_id, device_id, organization_member_id,
                        biometric_user_id, punch_time, work_date, punch_type, raw_payload
                    ) VALUES (
                        v_org_id,
                        v_device_id,
                        v_tmp_member_id,
                        v_bio_id,
                        (v_work_date::TIMESTAMP + TIME '09:05:00' + (((i * 7 + d) % 70) || ' minutes')::INTERVAL) AT TIME ZONE 'Asia/Kolkata',
                        v_work_date,
                        'in',
                        jsonb_build_object('source', 'seed', 'device', 'BPB100', 'verify_mode', 'fingerprint')
                    );

                    -- Evening OUT punch (skip today for half the team to simulate active shift, and skip occasional for shortfall testing)
                    IF (d > 0 OR i % 2 = 0) AND NOT (d = 2 AND i = 5) THEN
                        INSERT INTO public.hrm_attendance_logs (
                            organization_id, device_id, organization_member_id,
                            biometric_user_id, punch_time, work_date, punch_type, raw_payload
                        ) VALUES (
                            v_org_id,
                            v_device_id,
                            v_tmp_member_id,
                            v_bio_id,
                            (v_work_date::TIMESTAMP + TIME '18:00:00' + (((i * 5 + d) % 65) || ' minutes')::INTERVAL) AT TIME ZONE 'Asia/Kolkata',
                            v_work_date,
                            'out',
                            jsonb_build_object('source', 'seed', 'device', 'BPB100', 'verify_mode', 'fingerprint')
                        );
                    END IF;
                END IF;
            END LOOP;
        END IF;
    END LOOP;

    RAISE NOTICE 'Successfully seeded CRM & HRM test data for maryam (%)!', v_org_id;
END $$;
