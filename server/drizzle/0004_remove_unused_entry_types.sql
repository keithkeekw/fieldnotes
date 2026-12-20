DELETE FROM `entry_types`
WHERE `name` IN ('1-on-1', 'Coaching')
  AND `id` NOT IN (SELECT DISTINCT `entry_type_id` FROM `entries`);
