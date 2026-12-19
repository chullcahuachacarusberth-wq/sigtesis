package pe.edu.unamba.sigtesis.tesis;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface TesisRepository extends JpaRepository<Tesis, Long> {
}