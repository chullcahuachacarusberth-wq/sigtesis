INSERT INTO seguridad.usuarios (email, password_hash, nombres, apellidos, debe_cambiar_password)
VALUES ('admin@unamba.edu.pe',
        '$2a$12$LQv3c1yqBWVHxkd0LHAkCOYz6TtxMQJqhN8/LewKyD7tJ3NQxJ0y',
        'Admin', 'Sistema', false);

INSERT INTO seguridad.usuario_roles (usuario_id, rol_id)
SELECT u.id, r.id
FROM seguridad.usuarios u, seguridad.roles r
WHERE u.email = 'admin@unamba.edu.pe' AND r.codigo = 'SUPERADMIN';

SELECT u.email, r.codigo AS rol
FROM seguridad.usuarios u
JOIN seguridad.usuario_roles ur ON ur.usuario_id = u.id
JOIN seguridad.roles r ON r.id = ur.rol_id
WHERE u.email = 'admin@unamba.edu.pe';