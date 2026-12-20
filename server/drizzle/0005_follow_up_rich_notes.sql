UPDATE `follow_ups`
SET `notes` = '<p>' || replace(
  replace(
    replace(
      replace(
        replace(`notes`, '&', '&amp;'),
        '<', '&lt;'
      ),
      '>', '&gt;'
    ),
    char(13), ''
  ),
  char(10), '</p><p>'
) || '</p>'
WHERE trim(`notes`) <> '' AND `notes` NOT LIKE '<%';
