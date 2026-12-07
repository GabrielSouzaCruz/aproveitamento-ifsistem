package ifsuldeminas.edu.br.ifsystem.aproveitamento.config;

import org.springframework.boot.web.server.Compression;
import org.springframework.boot.web.server.WebServerFactoryCustomizer;
import org.springframework.boot.web.server.servlet.ConfigurableServletWebServerFactory;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.CacheControl;
import org.springframework.util.unit.DataSize;
import org.springframework.web.servlet.config.annotation.ResourceHandlerRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

import java.time.Duration;

/**
 * Carregamento do front: cache longo nos estaticos e gzip nas respostas de texto. Em codigo (e nao em
 * application.properties) para valer igual em producao e nos testes, que usam outro application.properties.
 * O HTML fica sem cache e versiona os includes: ver {@link PaginasController}.
 */
@Configuration
public class WebConfig implements WebMvcConfigurer {
    public static final CacheControl CACHE_LONGO = CacheControl.maxAge(Duration.ofDays(365)).cachePublic();

    static final String[] TIPOS_COMPRIMIDOS = {"application/json", "application/javascript", "text/javascript",
            "text/css", "text/html", "text/plain", "image/svg+xml"};

    @Override
    public void addResourceHandlers(ResourceHandlerRegistry registry) {
        // Padroes com curinga (num padrao exato o caminho dentro da pasta sairia vazio); o curinga tira o
        // prefixo do caminho, entao cada pasta tem a sua localizacao.
        registry.addResourceHandler("/*.js", "/*.css").addResourceLocations("classpath:/static/")
                .setCacheControl(CACHE_LONGO);
        for (String pasta : new String[]{"js", "img", "fonts"})
            registry.addResourceHandler("/" + pasta + "/**").addResourceLocations("classpath:/static/" + pasta + "/")
                    .setCacheControl(CACHE_LONGO);
    }

    @Bean
    WebServerFactoryCustomizer<ConfigurableServletWebServerFactory> compressaoGzip() {
        return fabrica -> {
            Compression c = new Compression();
            c.setEnabled(true);
            c.setMimeTypes(TIPOS_COMPRIMIDOS);
            c.setMinResponseSize(DataSize.ofKilobytes(1));
            fabrica.setCompression(c);
        };
    }
}
