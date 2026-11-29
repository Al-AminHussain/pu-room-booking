-- Sample room inventory — 10 rooms.
-- Apply AFTER 001_init.sql in the Supabase Dashboard SQL Editor.
-- These are UNVERIFIED sample records (is_demo = true). Room names, capacities
-- and equipment are test data, not confirmed university inventory.
-- building / floor are left NULL until the user supplies verified values.
-- Re-runnable: ON CONFLICT DO NOTHING.

insert into public.rooms
  (room_code, room_name, room_type, capacity, equipment, description, is_demo)
values
  ('101', 'Classroom 101', 'classroom', 40,
   array['Projector', 'Whiteboard'],
   null, true),
  ('102', 'Classroom 102', 'classroom', 35,
   array['Projector', 'Whiteboard'],
   null, true),
  ('201', 'Classroom 201', 'classroom', 50,
   array['Projector', 'Whiteboard', 'Sound system'],
   null, true),
  ('202', 'Classroom 202', 'classroom', 30,
   array['Whiteboard'],
   null, true),
  ('301', 'Classroom 301', 'classroom', 45,
   array['Projector', 'Whiteboard'],
   null, true),
  ('SEM-A', 'Seminar Room A', 'seminar_room', 20,
   array['Projector', 'Conference table'],
   null, true),
  ('SEM-B', 'Seminar Room B', 'seminar_room', 15,
   array['Whiteboard', 'Conference table'],
   null, true),
  ('LAB-1', 'Computer Lab 1', 'lab', 30,
   array['Desktop computers', 'Projector'],
   null, true),
  ('LAB-2', 'Computer Lab 2', 'lab', 30,
   array['Desktop computers', 'Projector'],
   null, true),
  ('SCI-1', 'Science Lab 1', 'lab', 25,
   array['Lab benches', 'Whiteboard'],
   null, true)
on conflict (room_code) do nothing;

-- Verify: should return 10.
select count(*) as room_count from public.rooms;
