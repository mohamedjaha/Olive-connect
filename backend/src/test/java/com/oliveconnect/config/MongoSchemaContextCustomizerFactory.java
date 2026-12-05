package com.oliveconnect.config;

import org.springframework.beans.factory.support.BeanDefinitionBuilder;
import org.springframework.beans.factory.support.BeanDefinitionRegistry;
import org.springframework.context.ConfigurableApplicationContext;
import org.springframework.test.context.ContextConfigurationAttributes;
import org.springframework.test.context.ContextCustomizer;
import org.springframework.test.context.ContextCustomizerFactory;
import org.springframework.test.context.MergedContextConfiguration;

import java.util.List;

/**
 * Enregistre {@link MongoSchemaInitializer} dans chaque contexte de test
 * Spring (audit C6) : le schema (validateurs + index de {@code init-db.json})
 * est applique automatiquement, sur la vraie base configuree par les
 * properties de la classe de test. Enregistre via {@code spring.factories}.
 */
public class MongoSchemaContextCustomizerFactory implements ContextCustomizerFactory {

    @Override
    public ContextCustomizer createContextCustomizer(Class<?> testClass,
                                                     List<ContextConfigurationAttributes> attributes) {
        return new ContextCustomizer() {
            @Override
            public void customizeContext(ConfigurableApplicationContext context,
                                         MergedContextConfiguration mergedConfig) {
                BeanDefinitionRegistry registry = (BeanDefinitionRegistry) context.getBeanFactory();
                if (!registry.containsBeanDefinition("mongoSchemaInitializer")) {
                    registry.registerBeanDefinition("mongoSchemaInitializer",
                            BeanDefinitionBuilder.genericBeanDefinition(MongoSchemaInitializer.class)
                                    .getBeanDefinition());
                }
            }

            @Override
            public int hashCode() {
                return getClass().hashCode();
            }

            @Override
            public boolean equals(Object obj) {
                return obj != null && getClass() == obj.getClass();
            }
        };
    }
}
