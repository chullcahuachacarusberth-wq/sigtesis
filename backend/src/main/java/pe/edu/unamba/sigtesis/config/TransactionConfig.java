package pe.edu.unamba.sigtesis.config;

import org.springframework.context.annotation.Configuration;
import org.springframework.transaction.annotation.EnableTransactionManagement;

@Configuration
@EnableTransactionManagement(order = 10)   // ← @Transactional corre antes que nuestro aspecto
public class TransactionConfig {}