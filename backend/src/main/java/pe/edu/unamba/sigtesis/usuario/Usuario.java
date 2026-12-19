package pe.edu.unamba.sigtesis.usuario;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.time.OffsetDateTime;

@Entity
@Table(name = "usuarios", schema = "seguridad")
@Getter @Setter
public class Usuario {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(columnDefinition = "citext", nullable = false, unique = true)
    private String email;

    @Column(name = "password_hash", nullable = false)
    private String passwordHash;

    private String nombres;
    private String apellidos;
    private String dni;
    private String telefono;

    private boolean activo;
    private boolean debeCambiarPassword;

    private short intentosFallidos;

    @Column(name = "bloqueado_hasta")
    private OffsetDateTime bloqueadoHasta;

    @Column(name = "ultimo_acceso")
    private OffsetDateTime ultimoAcceso;
}