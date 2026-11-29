-- Demo room inventory — 10 rooms.
-- Apply AFTER 001_init.sql in the Supabase Dashboard SQL Editor.
-- These are UNVERIFIED demo records (is_demo = true). Room names, capacities
-- and equipment are test data, not confirmed University inventory.
-- building / floor are left NULL until the user supplies verified values.
-- Re-runnable: ON CONFLICT DO NOTHING.

insert into public.rooms
  (room_code, room_name, room_type, capacity, equipment, description, is_demo)
values
  ('DEMO-101', 'DEMO - Classroom 101', 'classroom', 40,
   array['Projector (demo)', 'Whiteboard (demo)'],
   'Demo record — not verified university inventory.', true),
  ('DEMO-102', 'DEMO - Classroom 102', 'classroom', 35,
   array['Projector (demo)', 'Whiteboard (demo)'],
   'Demo record — not verified university inventory.', true),
  ('DEMO-201', 'DEMO - Classroom 201', 'classroom', 50,
   array['Projector (demo)', 'Whiteboard (demo)', 'Sound system (demo)'],
   'Demo record — not verified university inventory.', true),
  ('DEMO-202', 'DEMO - Classroom 202', 'classroom', 30,
   array['Whiteboard (demo)'],
   'Demo record — not verified university inventory.', true),
  ('DEMO-301', 'DEMO - Classroom 301', 'classroom', 45,
   array['Projector (demo)', 'Whiteboard (demo)'],
   'Demo record — not verified university inventory.', true),
  ('DEMO-SEM-A', 'DEMO - Seminar Room A', 'seminar_room', 20,
   array['Projector (demo)', 'Conference table (demo)'],
   'Demo record — not verified university inventory.', true),
  ('DEMO-SEM-B', 'DEMO - Seminar Room B', 'seminar_room', 15,
   array['Whiteboard (demo)', 'Conference table (demo)'],
   'Demo record — not verified university inventory.', true),
  ('DEMO-LAB-1', 'DEMO - Computer Lab 1', 'lab', 30,
   array['Desktop computers (demo)', 'Projector (demo)'],
   'Demo record — not verified university inventory.', true),
  ('DEMO-LAB-2', 'DEMO - Computer Lab 2', 'lab', 30,
   array['Desktop computers (demo)', 'Projector (demo)'],
   'Demo record — not verified university inventory.', true),
  ('DEMO-SCI-1', 'DEMO - Science Lab 1', 'lab', 25,
   array['Lab benches (demo)', 'Whiteboard (demo)'],
   'Demo record — not verified university inventory.', true)
on conflict (room_code) do nothing;

-- Verify: should return 10.
select count(*) as room_count from public.rooms;
