package pe.edu.unamba.sigtesis.tesis;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;
import java.time.OffsetDateTime;

@Entity
@Table(name = "tesis", schema = "tesis")
@Getter @Setter
public class Tesis {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    // insertable = false porque la BD lo genera con un trigger
    @Column(nullable = false, length = 30)
    private String codigo;

    @Column(name = "escuela_id", nullable = false)
    private Long escuelaId;

    @Column(nullable = false, length = 500)
    private String titulo;

    private String resumen;

    @Column(name = "creado_por", insertable = false, updatable = false)
    private Long creadoPor;

    @Column(name = "created_at", insertable = false, updatable = false)
    private OffsetDateTime createdAt;
}