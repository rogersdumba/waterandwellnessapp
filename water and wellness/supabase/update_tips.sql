-- Clear old tips and insert new ones
DELETE FROM wellness_tips;

INSERT INTO wellness_tips (title, description) VALUES
  ('Hydrate for Focus', 'Even mild dehydration can lead to brain fog and reduced concentration. Keep a glass of water nearby while working.'),
  ('The Glowing Skin Secret', 'Drinking enough water keeps your skin hydrated from within, promoting a healthy, natural glow and reducing dryness.'),
  ('Boost Your Metabolism', 'Drinking cold water can slightly increase your metabolic rate as your body works to warm the water to body temperature.'),
  ('Natural Energy Lift', 'Feeling tired? Instead of caffeine, try a tall glass of water. Fatigue is often one of the first signs of dehydration.'),
  ('Aid Your Digestion', 'Water is essential for a healthy digestive system. It helps break down food and prevents constipation naturally.'),
  ('Prevent Mid-day Headaches', 'Many tension headaches are caused by dehydration. Stay ahead by drinking water consistently throughout the day.');
