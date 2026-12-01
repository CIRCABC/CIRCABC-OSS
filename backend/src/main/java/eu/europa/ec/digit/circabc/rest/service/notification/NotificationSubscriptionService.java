/**
 * ***************************************************************************** Copyright 2006
 * European Community
 *
 * <p>Licensed under the EUPL, Version 1.1 or - as soon they will be approved by the European
 * Commission - subsequent versions of the EUPL (the "Licence"); You may not use this work except in
 * compliance with the Licence. You may obtain a copy of the Licence at:
 *
 * <p>https://joinup.ec.europa.eu/software/page/eupl
 *
 * <p>Unless required by applicable law or agreed to in writing, software distributed under the
 * Licence is distributed on an "AS IS" basis, WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either
 * express or implied. See the Licence for the specific language governing permissions and
 * limitations under the Licence.
 * ****************************************************************************
 */
package eu.europa.ec.digit.circabc.rest.service.notification;

import io.swagger.model.NotifiableUser;
import io.swagger.model.NotificationStatus;
import java.util.Set;
import org.alfresco.service.Auditable;
import org.alfresco.service.cmr.repository.InvalidNodeRefException;
import org.alfresco.service.cmr.repository.NodeRef;

/**
 * Low level service that manages notification subscriptions on repository nodes.
 *
 * <p>It resolves and mutates the notification status ({@link NotificationStatus}) granted to or
 * denied for authorities (users or groups) on a given {@link NodeRef}. Notification settings are
 * computed by walking from the target node up to its enclosing InterestGroup, allowing callers to
 * determine which users should be notified, inspect per-authority notification reports and
 * grant, remove or update subscriptions.
 *
 * @author yanick pignot
 * <p>Migration 3.1 -> 3.4.6 - 02/12/2011 Commented the key parameter of the @Auditable
 * annotation. Commented the deprecated @PublicService annotation.
 */
// @PublicService
public interface NotificationSubscriptionService {
  /**
   * Get the AuthorityNotification that is granted/denied to the given authority
   *
   * @param nodeRef   - the reference to the node
   * @param authority - the authority that match the permission
   * @return notification status
   * @throws InvalidNodeRefException error if the given node is invalid or not under an
   *                                 InterestGroup
   */
  @Auditable(
    /* key = Auditable.Key.ARG_0, */ parameters = { "nodeRef", "authority" }
  )
  AuthorityNotification getAuthorityNotificationStatus(
    final NodeRef nodeRef,
    final String authority
  ) throws InvalidNodeRefException;

  /**
   * Get all the notifiable users. The process compute the notification status from the given node
   * to its interest group.
   *
   * @param nodeRef the from from which the status will be computed (can be any kind of node -
   *                space, content, topic, ....)
   * @return the set of users to notify
   * @throws InvalidNodeRefException error if the given node is invalid or not under an
   *                                 InterestGroup
   */
  @Auditable(/* key = Auditable.Key.ARG_0, */ parameters = { "nodeRef" })
  Set<NotifiableUser> getNotifiableUsers(final NodeRef nodeRef)
    throws InvalidNodeRefException;

  /**
   * Tell whether one single user would actually be notified for the given node.
   *
   * <p>This is the single-user counterpart of {@link #getNotifiableUsers(NodeRef)}: it answers the
   * same question for one user without computing (and enriching) the whole set of notifiable users
   * of the node.
   *
   * @param nodeRef  the node for which the check is done (can be any kind of node - space, content,
   *                 topic, ....)
   * @param userName the user name to check; a blank or unknown user is not notifiable
   * @return {@code true} if the user would be notified for this node, {@code false} otherwise
   * @throws InvalidNodeRefException error if the given node is invalid or not under an
   *                                 InterestGroup
   */
  @Auditable(
    /* key = Auditable.Key.ARG_0, */ parameters = { "nodeRef", "userName" }
  )
  boolean isUserNotifiable(final NodeRef nodeRef, final String userName)
    throws InvalidNodeRefException;

  /**
   * Get all the AuthorityNotification that are granted/denied to the current authentication for the
   * given node
   *
   * @param nodeRef - the reference to the node
   * @return the set of notification status
   */
  @Auditable(/* key = Auditable.Key.ARG_0, */ parameters = { "nodeRef" })
  Set<AuthorityNotification> getNotifications(final NodeRef nodeRef);

  /**
   * Get the notification report of a given user authority for a given node
   *
   * @param nodeRef       - the reference to the node
   * @param userAuthority - the authority that match the permission
   * @return the full report
   */
  @Auditable(
    /* key = Auditable.Key.ARG_0, */ parameters = { "nodeRef", "userAuthority" }
  )
  UserNotificationReport getUserNotificationReport(
    final NodeRef nodeRef,
    final String userAuthority
  );

  /**
   * Remove the notification settings of the given authority on the current node.
   *
   * @param nodeRef   where the notification status settings will removed
   * @param authority who losts the notification status setting
   */
  @Auditable(
    /* key = Auditable.Key.ARG_0, */ parameters = { "nodeRef", "authority" }
  )
  void removeNotification(final NodeRef nodeRef, final String authority);

  /**
   * Set a specific notification status on a node for the given authority.
   *
   * @param nodeRef   the reference to the node on which the notification status is set
   * @param authority the authority (user or group) whose notification status is being set
   * @param status    the notification status to apply
   */
  @Auditable(
    /* key = Auditable.Key.ARG_0, */ parameters = {
      "nodeRef", "authority", "status",
    }
  )
  void setNotificationStatus(
    final NodeRef nodeRef,
    final String authority,
    final NotificationStatus status
  );
}
