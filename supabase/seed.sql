-- RoomBook MVP: Seed Rooms
INSERT INTO public.rooms (id, name, capacity, location)
VALUES
  ('a', 'Phòng A', 6, 'Khu A, Tầng 2'),
  ('b', 'Phòng B', 10, 'Khu Thư viện, Tầng 2'),
  ('c', 'Phòng C', 4, 'Khu Yên tĩnh, Tầng 3')
ON CONFLICT (id) DO UPDATE
SET
  name = EXCLUDED.name,
  capacity = EXCLUDED.capacity,
  location = EXCLUDED.location;
